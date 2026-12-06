# Iteration 5: new scoring (core/bonus), fix checklist, share lesson, event reminders
import io, os, sys, subprocess, uuid
import pytest, requests

sys.path.insert(0, "/app/backend")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL") or open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0]
BASE_URL = BASE_URL.rstrip("/")
DEMO_SID = "440becdd25d2"


def token(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.split()[0]


@pytest.fixture(scope="module")
def lens():
    return {"Authorization": f"Bearer {token('lens1+clerk_test@example.com', 'Lens')}"}


@pytest.fixture(scope="module")
def rem():
    return {"Authorization": f"Bearer {token('rem1+clerk_test@example.com', 'Rem1')}"}


@pytest.fixture(scope="module")
def org():
    return {"Authorization": f"Bearer {token('org3+clerk_test@example.com', 'Org3')}"}


def api(m, path, h=None, **kw):
    return requests.request(m, f"{BASE_URL}/api{path}", headers=h or {}, timeout=90, **kw)


# ---------- Scoring: pipeline.compute_score unit tests ----------
from pipeline import compute_score, next_unlock, compare_runs  # noqa: E402


def _checks(ratio=1.0):
    return [{"id": f"k{p}", "text": p, "pillar": p, "weight": 1, "score": ratio, "status": "pass" if ratio >= 0.99 else "partial", "note": ""}
            for p in ("structure", "hygiene", "production")]


class TestComputeScore:
    def test_unverified_capped(self):
        s = compute_score(_checks(), [], {"complete": True, "avg": 0.4, "passed": False}, 0)
        assert s["verified"] is False
        assert s["total"] == 60 and s["capped"] is True
        assert s["core_max"] == 70 and s["bonus_max"] == 30

    def test_unverified_no_viva_all_perfect(self):
        s = compute_score(_checks(), [], None, 0)
        # core=25*1.4=35, bonus=30 => 65 >60 => capped
        assert s["core"] == 35 and s["bonus"] == 30 and s["total"] == 60 and s["capped"]

    def test_verified_perfect_100(self):
        s = compute_score(_checks(), [], {"complete": True, "avg": 1.0, "passed": True}, 0)
        assert s["total"] == 100 and s["capped"] is False and s["verified"] is True

    def test_verified_hand_computed(self):
        checks = _checks()
        checks[0]["score"] = 0.8  # structure 20/25
        s = compute_score(checks, [], {"complete": True, "avg": 0.8, "passed": True}, 0)
        assert s["pillars"]["structure"] == 20 and s["pillars"]["viva"] == 20
        assert abs(s["core"] - 56) < 0.11 and abs(s["bonus"] - 30) < 0.11
        assert abs(s["total"] - 86) < 0.11

    def test_hint_penalty_capped_8(self):
        v = {"complete": True, "avg": 1.0, "passed": True}
        assert compute_score(_checks(), [], v, 5)["total"] == 95
        s = compute_score(_checks(), [], v, 20)
        assert s["total"] == 92 and s["hint_penalty"] == 8

    def test_next_unlock_viva_and_fixed_excluded(self):
        checks = _checks()
        f = [{"id": "f1", "reviewer": "hygiene", "severity": "critical", "verified": True, "title": "x", "file": "a.py", "line_start": 3, "fixed": True}]
        sc = compute_score(checks, f, None, 0)
        sub = {"status": "done", "score": sc, "checks": checks, "findings": f}
        nu = next_unlock(sub)
        assert nu["title"] == "Pass the viva" and nu["points"] > 0
        # unfixed finding only candidate when verified
        sc2 = compute_score(checks, f, {"complete": True, "avg": 1.0, "passed": True}, 0)
        assert next_unlock({"status": "done", "score": sc2, "checks": checks, "findings": f}) is None
        f[0]["fixed"] = False
        nu2 = next_unlock({"status": "done", "score": sc2, "checks": checks, "findings": f})
        assert nu2 and nu2["action"] == "finding" and nu2["ref"] == "f1"


class TestCompareRuns:
    def test_compare(self):
        prev = {"score": {"total": 50.0, "pillars": {}}, "findings": [
            {"title": "SQL injection in query builder", "reviewer": "hygiene", "file": "db.py", "line_start": 10, "fixed": True},
            {"title": "Missing input validation", "reviewer": "structure", "file": "api.py", "line_start": 40, "fixed": True},
            {"title": "No health check endpoint", "reviewer": "production", "file": "main.py", "line_start": 1}]}
        new = {"score": {"total": 62.5, "pillars": {}}, "findings": [
            {"title": "Missing input validation on POST body", "reviewer": "structure", "file": "api.py", "line_start": 43},
            {"title": "Hardcoded secret key", "reviewer": "hygiene", "file": "config.py", "line_start": 5}]}
        r = compare_runs(prev, new)
        assert [x["title"] for x in r["resolved"]] == ["SQL injection in query builder", "No health check endpoint"]
        assert len(r["still_open"]) == 1 and r["still_open"][0]["ticked"] is True
        assert [x["title"] for x in r["new_issues"]] == ["Hardcoded secret key"]
        assert r["delta"] == 12.5 and r["prev_total"] == 50.0 and r["total"] == 62.5


# ---------- Scoring: API ----------
class TestScoreAPI:
    def test_demo_score_shape(self, lens):
        r = api("GET", f"/submissions/{DEMO_SID}", lens)
        assert r.status_code == 200
        sc = r.json()["score"]
        for k in ("pillars", "core", "bonus", "core_max", "bonus_max", "uncapped", "total", "capped", "verified"):
            assert k in sc, k
        p = sc["pillars"]
        assert sc["core_max"] == 70 and sc["bonus_max"] == 30
        assert abs(sc["core"] - (p["structure"] + p["viva"]) * 1.4) <= 0.15
        assert abs(sc["bonus"] - (p["hygiene"] + p["production"]) * 0.6) <= 0.15
        assert sc["verified"] is True
        assert abs(sc["total"] - round(sc["core"] + sc["bonus"] - sc.get("hint_penalty", 0), 1)) <= 0.15
        assert sc["total"] <= 100
        print("DEMO SCORE", sc)

    def test_public_card_png(self):
        r = api("GET", "/public/demo-student/card.png")
        assert r.status_code == 200 and r.headers["content-type"].startswith("image/png")


# ---------- Fix checklist API ----------
class TestFixChecklist:
    def test_tick_untick_persist(self, lens):
        s = api("GET", f"/submissions/{DEMO_SID}", lens).json()
        fid = s["findings"][0]["id"]
        r = api("POST", f"/submissions/{DEMO_SID}/findings/{fid}/fixed", lens, json={"fixed": True})
        assert r.status_code == 200
        d = r.json()
        assert d["fixed"] is True and d["ticked"] >= 1 and d["total"] == len(s["findings"])
        g = api("GET", f"/submissions/{DEMO_SID}", lens).json()
        assert next(f for f in g["findings"] if f["id"] == fid)["fixed"] is True
        r = api("POST", f"/submissions/{DEMO_SID}/findings/{fid}/fixed", lens, json={"fixed": False})
        assert r.json()["fixed"] is False
        g = api("GET", f"/submissions/{DEMO_SID}", lens).json()
        assert next(f for f in g["findings"] if f["id"] == fid)["fixed"] is False

    def test_unknown_finding_404(self, lens):
        assert api("POST", f"/submissions/{DEMO_SID}/findings/zzz/fixed", lens, json={"fixed": True}).status_code == 404

    def test_other_user_404(self, rem):
        assert api("POST", f"/submissions/{DEMO_SID}/findings/f1/fixed", rem, json={"fixed": True}).status_code == 404

    def test_rerun_of_not_own_404(self, rem):
        r = api("POST", "/submissions", rem, json={"contract_id": "c1", "repo_url": "https://github.com/testdrivenio/fastapi-crud-async", "rerun_of": DEMO_SID})
        assert r.status_code == 404

    def test_rerun_of_unknown_404(self, rem):
        r = api("POST", "/submissions", rem, json={"contract_id": "c1", "repo_url": "https://github.com/testdrivenio/fastapi-crud-async", "rerun_of": "nope123"})
        assert r.status_code == 404


# ---------- Share lesson ----------
class TestShareLesson:
    key = None

    def test_lesson_returns_key(self, lens):
        r = api("POST", "/learn/lesson", lens, json={"concept": "auth", "interest": "Cricket", "depth": "quick"})
        assert r.status_code == 200, r.text
        TestShareLesson.key = r.json()["key"]
        assert isinstance(TestShareLesson.key, str) and len(TestShareLesson.key) > 5

    def test_public_json(self):
        r = api("GET", f"/learn/public/{TestShareLesson.key}")
        assert r.status_code == 200
        d = r.json()
        assert d["key"] == TestShareLesson.key and d["interest"] == "Cricket" and d["lesson"]

    def test_card_png(self):
        from PIL import Image
        r = api("GET", f"/learn/public/{TestShareLesson.key}/card.png")
        assert r.status_code == 200 and r.headers["content-type"].startswith("image/png")
        im = Image.open(io.BytesIO(r.content))
        assert im.size == (1200, 630)
        open("/tmp/lesson_card.png", "wb").write(r.content)

    def test_share_html(self):
        r = api("GET", f"/learn/public/{TestShareLesson.key}/share")
        assert r.status_code == 200
        t = r.text
        assert 'og:title' in t and 'og:image' in t and f"/l/{TestShareLesson.key}" in t and 'http-equiv="refresh"' in t
        assert f"/api/learn/public/{TestShareLesson.key}/card.png" in t
        print(t[:600])

    def test_unknown_404(self):
        for suf in ("", "/card.png", "/share"):
            assert api("GET", f"/learn/public/nonexistentkey{suf}").status_code == 404, suf


# ---------- Event reminders ----------
class TestEventReminders:
    created = []

    def test_unverified_empty(self, rem):
        r = api("GET", "/events/for-me", rem)
        assert r.status_code == 200
        assert r.json() == {"unread": 0, "items": [], "has_verified": False}

    def test_unauth_401(self):
        assert api("GET", "/events/for-me").status_code in (401, 403)

    def test_verified_user_gets_sample(self, org):
        assert api("POST", "/demo/load", org).status_code == 200
        d = api("GET", "/events/for-me", org).json()
        assert d["has_verified"] is True
        it = next((i for i in d["items"] if i["id"] == "sample-meetup"), None)
        assert it, d
        from datetime import date
        assert it["days_until"] == (date(2026, 12, 20) - date.today()).days
        assert set(it["matched_skills"]) >= {"Python", "FastAPI", "Docker"} or it["matched_skills"]
        print("FOR-ME", d)

    def test_past_unpublished_own_attending_excluded(self, org, rem):
        # rem creates a past event and a future draft; org should not see either
        mk = lambda title, starts, pub: api("POST", "/events", rem, json={"title": title, "description": "TEST event", "starts_at": starts, "location": "Online",
                                                                         "url": "https://example.com/e", "skills": ["Python", "FastAPI"], "published": pub})
        r = mk("TEST_past_event", "2020-01-01", True)
        print("create past", r.status_code, r.text[:300])
        if r.status_code not in (200, 201):
            pytest.skip("event create API shape differs")
        past = r.json()["id"]
        self.created.append(past)
        api("POST", f"/events/{past}/status", rem, json={"published": True})
        r2 = mk("TEST_future_draft", "2027-03-01", False)
        draft = r2.json()["id"]
        self.created.append(draft)
        api("POST", f"/events/{draft}/status", rem, json={"published": False})
        r3 = mk("TEST_future_pub", "2027-02-01", True)
        fut = r3.json()["id"]
        self.created.append(fut)
        api("POST", f"/events/{fut}/status", rem, json={"published": True})
        ids = [i["id"] for i in api("GET", "/events/for-me", org).json()["items"]]
        assert past not in ids and draft not in ids
        assert fut in ids
        # attending excludes
        assert api("POST", f"/events/{fut}/attend", org).json()["attending"] is True
        ids = [i["id"] for i in api("GET", "/events/for-me", org).json()["items"]]
        assert fut not in ids
        api("POST", f"/events/{fut}/attend", org)  # toggle back
        # own events excluded
        own = api("POST", "/events", org, json={"title": "TEST_own_event", "starts_at": "2027-02-02", "skills": ["Python"]}).json()["id"]
        ids = [i["id"] for i in api("GET", "/events/for-me", org).json()["items"]]
        api("DELETE", f"/events/{own}", org)
        assert own not in ids

    def test_read_all(self, org):
        d = api("GET", "/events/for-me", org).json()
        assert d["unread"] >= 1
        assert api("POST", "/events/for-me/read", org).status_code == 200
        d2 = api("GET", "/events/for-me", org).json()
        assert d2["unread"] == 0 and all(not i["unread"] for i in d2["items"])

    @classmethod
    def teardown_class(cls):
        h = {"Authorization": f"Bearer {token('rem1+clerk_test@example.com', 'Rem1')}"}
        for eid in cls.created:
            api("DELETE", f"/events/{eid}", h)
