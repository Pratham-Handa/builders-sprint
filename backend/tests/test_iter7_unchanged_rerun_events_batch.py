# Iteration 7: unchanged re-run shortcut, events batching refactor, health, share-card fonts
import os, subprocess, time
import pytest, requests

BASE_URL = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/")
REPO = "https://github.com/testdrivenio/fastapi-crud-async"
STATE = {}


def token(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.split()[0]


def api(m, path, h=None, **kw):
    return requests.request(m, f"{BASE_URL}/api{path}", headers=h or {}, timeout=90, **kw)


@pytest.fixture(scope="module")
def final1():
    return {"Authorization": f"Bearer {token('final1+clerk_test@example.com', 'Final')}"}


@pytest.fixture(scope="module")
def lens():
    return {"Authorization": f"Bearer {token('lens1+clerk_test@example.com', 'Lens')}"}


# ---------- Health / fonts ----------
class TestHealthAndCards:
    def test_health(self):
        r = api("GET", "/health")
        assert r.status_code == 200 and r.json() == {"ok": True}

    @pytest.mark.parametrize("path", ["/public/demo-student/card.png", "/learn/public/79929a91df2fa369d6a6/card.png"])
    def test_cards_png(self, path):
        r = api("GET", path)
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("image/png")
        assert r.content[:8] == b"\x89PNG\r\n\x1a\n" and len(r.content) > 5000


# ---------- Unchanged re-run ----------
class TestUnchangedRerun:
    def test_rerun_unchanged(self, final1):
        subs = api("GET", "/overview", final1).json()["history"]
        done = [s for s in subs if s.get("status") == "done" and s.get("repo") == "testdrivenio/fastapi-crud-async"]
        done.sort(key=lambda s: s.get("created_at") or "", reverse=True)
        assert done, "no done submission for final1"
        prev_id = done[0]["id"]
        prev = api("GET", f"/submissions/{prev_id}", final1).json()
        t0 = time.time()
        r = api("POST", "/submissions", final1, json={"contract_id": "c1", "repo_url": REPO, "rerun_of": prev_id})
        assert r.status_code == 200, r.text
        sid = r.json()["id"]
        STATE["rerun_sid"] = sid
        s = None
        for _ in range(60):
            s = api("GET", f"/submissions/{sid}", final1).json()
            if s["status"] != "running":
                break
            time.sleep(1)
        took = time.time() - t0
        print(f"prev={prev_id} new={sid} took={took:.1f}s")
        assert s["status"] == "done", s
        assert took < 25, f"unchanged rerun too slow ({took:.1f}s) - LLM probably called"
        assert s["rerun"]["unchanged"] is True
        assert s["rerun"]["delta"] == 0, s["rerun"]
        assert [f["id"] for f in s["findings"]] == [f["id"] for f in prev["findings"]]
        assert [c.get("id") for c in s["checks"]] == [c.get("id") for c in prev["checks"]]
        assert (s.get("viva") or {}).get("passed") == (prev.get("viva") or {}).get("passed")
        assert s["score"]["verified"] == prev["score"]["verified"] is True
        assert abs(s["score"]["total"] - prev["score"]["total"]) < 0.01

    def test_rerun_other_repo_400(self, final1):
        sid = STATE.get("rerun_sid")
        if not sid:
            pytest.skip("no rerun")
        r = api("POST", "/submissions", final1, json={"contract_id": "c1", "repo_url": "https://github.com/tiangolo/full-stack-fastapi-template", "rerun_of": sid})
        assert r.status_code == 400


# ---------- Events batching ----------
class TestEvents:
    def test_list_anonymous_sample(self):
        evs = api("GET", "/events").json()
        sample = [e for e in evs if e.get("sample") or e["id"] == "sample-meetup"]
        assert sample, [e["id"] for e in evs]
        e = sample[0]
        STATE["sample"] = e["id"]
        assert e["attending_count"] >= 1
        demo = [a for a in e["verified_attendees"] if a["handle"] == "demo-student"]
        assert demo and demo[0]["matched_skills"]
        assert e["i_am_attending"] is False and e["mine"] is False
        assert all("is_listing" not in x for x in evs)

    def test_detail(self):
        r = api("GET", f"/events/{STATE.get('sample', 'sample-meetup')}")
        assert r.status_code == 200 and r.json()["verified_attendees"]

    def test_for_me_and_read(self, lens):
        assert api("POST", "/demo/load", lens).status_code == 200
        fm = api("GET", "/events/for-me", lens).json()
        print("for-me", fm)
        assert fm["has_verified"] is True
        ids = [i["id"] for i in fm["items"]]
        assert STATE.get("sample", "sample-meetup") in ids or not fm["items"] == []
        assert api("POST", "/events/for-me/read", lens).status_code == 200
        fm2 = api("GET", "/events/for-me", lens).json()
        assert fm2["unread"] == 0

    def test_crud_attend_badges(self, final1, lens):
        r = api("POST", "/events", final1, json={"title": "TEST_iter7 meetup", "description": "d", "starts_at": "2027-03-01 18:00", "location": "Online",
                                               "url": "", "skills": ["Python", "FastAPI"], "source": "form"})
        assert r.status_code == 200, r.text
        eid = r.json()["id"]
        was_public = api("GET", "/me", lens).json().get("public")
        assert api("POST", "/profile/publish", lens, json={"public": True}).status_code == 200
        try:
            raw = api("GET", f"/events/{eid}").json()
            assert "is_listing" not in raw
            mine = api("GET", "/events/mine", final1).json()
            assert any(e["id"] == eid and e["mine"] for e in mine)
            a = api("POST", f"/events/{eid}/attend", lens).json()
            assert a["attending"] is True
            e = api("GET", f"/events/{eid}", lens).json()
            assert e["i_am_attending"] and e["attending_count"] == 1
            print("verified before edit", e["verified_attendees"])
            before = len(e["verified_attendees"])
            assert before == 1 and set(e["verified_attendees"][0]["matched_skills"]) & {"Python", "FastAPI"}
            r = api("PUT", f"/events/{eid}", final1, json={"title": "TEST_iter7 meetup edited", "description": "d", "starts_at": "2027-03-01 18:00",
                                                        "location": "Online", "url": "", "skills": ["Haskell"], "source": "form"})
            assert r.status_code == 200
            e2 = api("GET", f"/events/{eid}", lens).json()
            assert e2["title"].endswith("edited") and e2["skills"] == ["Haskell"]
            assert e2["verified_attendees"] == []
            print("before", before, "after", len(e2["verified_attendees"]))
            STATE["badge_before"] = before
            assert api("POST", f"/events/{eid}/attend", lens).json()["attending"] is False
            assert api("POST", f"/events/{eid}/status", final1, json={"published": False}).json()["status"] == "draft"
            assert api("GET", f"/events/{eid}").status_code == 404
            assert api("GET", f"/events/{eid}", final1).status_code == 200
        finally:
            api("POST", "/profile/publish", lens, json={"public": bool(was_public)})
            assert api("DELETE", f"/events/{eid}", final1).status_code == 200
        assert api("GET", f"/events/{eid}", final1).status_code == 404

    def test_import_listing(self, final1):
        r = api("POST", "/events/import/link", final1, json={"url": "https://lu.ma/discover"})
        print(r.status_code, r.text[:400])
        assert r.status_code == 200
        assert r.json().get("is_listing") is True
