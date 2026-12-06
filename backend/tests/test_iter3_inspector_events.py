# Iteration 3: Inspector plain-language findings, check help, events edit/unpublish, lesson streak
import os
import re
import subprocess
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
API = f"{BASE_URL}/api"


def tok(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.strip().splitlines()[0]


@pytest.fixture(scope="module")
def lens():
    s = requests.Session()
    s.headers["Authorization"] = "Bearer " + tok("lens1+clerk_test@example.com", "Lens")
    return s


@pytest.fixture(scope="module")
def org2():
    s = requests.Session()
    s.headers["Authorization"] = "Bearer " + tok("org2+clerk_test@example.com", "Org")
    return s


@pytest.fixture(scope="module")
def demo_id(lens):
    r = lens.post(f"{API}/demo/load")
    assert r.status_code == 200, r.text
    return r.json()["id"]


def assert_plain_finding(f):
    assert isinstance(f["problem"], str) and f["problem"].strip()
    assert isinstance(f["why_it_matters"], str) and f["why_it_matters"].strip()
    assert isinstance(f["fix_steps"], list) and len(f["fix_steps"]) >= 1
    assert all(isinstance(x, str) and x.strip() for x in f["fix_steps"])


# --- Inspector: demo submission shape ---
class TestInspectorData:
    def test_demo_findings_per_pillar(self, lens, demo_id):
        r = lens.get(f"{API}/submissions/{demo_id}?plain=1")
        assert r.status_code == 200
        d = r.json()
        counts = {}
        for f in d["findings"]:
            counts[f["reviewer"]] = counts.get(f["reviewer"], 0) + 1
            assert_plain_finding(f)
        assert counts == {"structure": 4, "hygiene": 3, "production": 3}, counts
        assert set(d["score"]["pillars"].keys()) >= {"structure", "hygiene", "production"}

    def test_demo_checks_help(self, lens, demo_id):
        d = lens.get(f"{API}/submissions/{demo_id}").json()
        assert d["checks"]
        for c in d["checks"]:
            assert c.get("detector"), c
            assert isinstance(c["help"], list) and len(c["help"]) == 3, c
            assert all(isinstance(x, str) and x for x in c["help"])
            assert c["pillar"] in ("structure", "hygiene", "production")

    def test_no_backticks_in_plain_text(self, lens, demo_id):
        d = lens.get(f"{API}/submissions/{demo_id}?plain=1").json()
        for f in d["findings"]:
            blob = f["problem"] + f["why_it_matters"] + " ".join(f["fix_steps"])
            assert "```" not in blob, f["id"]

    def test_oldfmt_plain_shape(self, lens):
        r = lens.get(f"{API}/submissions/oldfmt0001?plain=1", timeout=90)
        assert r.status_code == 200, r.text
        for f in r.json()["findings"]:
            assert_plain_finding(f)
        for c in r.json()["checks"]:
            assert isinstance(c.get("help"), list) and len(c["help"]) == 3

    def test_no_plain_fast(self, lens):
        r = lens.get(f"{API}/submissions/oldfmt0001", timeout=10)
        assert r.status_code == 200
        assert r.elapsed.total_seconds() < 5

    def test_other_user_cannot_read(self, org2, demo_id):
        assert org2.get(f"{API}/submissions/{demo_id}").status_code == 404


# --- Events edit / unpublish ---
class TestEvents:
    created = []

    def _onboard(self, s):
        s.post(f"{API}/onboarding/consent", json={"age_confirmed": True, "privacy_accepted": True})

    def test_full_event_flow(self, lens, org2):
        r = lens.post(f"{API}/events", json={"title": "TEST_iter3 meetup", "skills": ["Python", "FastAPI", "Docker"], "description": "d", "location": "Online"})
        assert r.status_code == 200, r.text
        eid = r.json()["id"]
        TestEvents.created.append(eid)
        assert any(e["id"] == eid for e in requests.get(f"{API}/events").json())
        # non-owner cannot modify
        assert org2.put(f"{API}/events/{eid}", json={"title": "hack", "skills": []}).status_code == 404
        assert org2.post(f"{API}/events/{eid}/status", json={"published": False}).status_code == 404
        assert org2.delete(f"{API}/events/{eid}").status_code == 404
        # unpublish
        r = lens.post(f"{API}/events/{eid}/status", json={"published": False})
        assert r.status_code == 200 and r.json()["status"] == "draft"
        assert not any(e["id"] == eid for e in requests.get(f"{API}/events").json())
        assert requests.get(f"{API}/events/{eid}").status_code == 404
        assert org2.get(f"{API}/events/{eid}").status_code == 404
        own = lens.get(f"{API}/events/{eid}")
        assert own.status_code == 200 and own.json()["status"] == "draft" and own.json()["mine"] is True
        mine = lens.get(f"{API}/events/mine").json()
        assert any(e["id"] == eid and e["status"] == "draft" for e in mine)
        # attend on draft blocked
        assert org2.post(f"{API}/events/{eid}/attend").status_code == 404
        # publish again
        assert lens.post(f"{API}/events/{eid}/status", json={"published": True}).json()["status"] == "published"
        assert requests.get(f"{API}/events/{eid}").status_code == 200
        # edit skills
        r = lens.put(f"{API}/events/{eid}", json={"title": "TEST_iter3 meetup edited", "skills": ["Kubernetes"]})
        assert r.status_code == 200
        g = requests.get(f"{API}/events/{eid}").json()
        assert g["skills"] == ["Kubernetes"] and g["title"] == "TEST_iter3 meetup edited"

    def test_badge_recompute_on_edit(self, lens):
        # lens1 attends own event; badge depends on lens1 having verified skills + public profile
        eid = TestEvents.created[0]
        lens.put(f"{API}/events/{eid}", json={"title": "TEST_iter3 meetup edited", "skills": ["Python"]})
        a = lens.post(f"{API}/events/{eid}/attend").json()
        assert a["attending"] is True
        g1 = lens.get(f"{API}/events/{eid}").json()
        assert g1["i_am_attending"] is True and g1["attending_count"] == 1
        lens.put(f"{API}/events/{eid}", json={"title": "TEST_iter3 meetup edited", "skills": ["Kubernetes"]})
        g2 = lens.get(f"{API}/events/{eid}").json()
        print("verified python:", g1["verified_attendees"], "verified k8s:", g2["verified_attendees"])
        assert g2["verified_attendees"] == [] or all("Kubernetes" in v["matched_skills"] for v in g2["verified_attendees"])

    def test_sample_meetup_badge(self):
        g = requests.get(f"{API}/events/sample-meetup").json()
        hs = [v["handle"] for v in g["verified_attendees"]]
        assert "demo-student" in hs

    def test_zz_cleanup(self, lens):
        for eid in TestEvents.created:
            assert lens.delete(f"{API}/events/{eid}").status_code == 200
            assert requests.get(f"{API}/events/{eid}").status_code == 404


# --- Lesson streak ---
class TestLearning:
    def test_public_learning(self):
        d = requests.get(f"{API}/public/demo-student").json()
        assert d["learning"]["lessons_done"] == 4
        assert d["learning"]["streak_days"] == 3
