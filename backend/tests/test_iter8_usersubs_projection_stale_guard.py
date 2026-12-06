# Iteration 8: user_subs projection (no stage_log/structure, limit 100) regression + stale-running startup guard
import os, subprocess, time, uuid
from datetime import datetime, timezone, timedelta
import pytest, requests
from pymongo import MongoClient

BASE_URL = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/")
ENV = dict(l.split("=", 1) for l in open("/app/backend/.env").read().splitlines() if "=" in l and not l.startswith("#"))
MONGO_URL, DB_NAME = ENV["MONGO_URL"].strip('"'), ENV["DB_NAME"].strip('"')


def token(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.split()[0]


def api(m, path, h=None, **kw):
    return requests.request(m, f"{BASE_URL}/api{path}", headers=h or {}, timeout=90, **kw)


@pytest.fixture(scope="module")
def users():
    return {"lens": {"Authorization": f"Bearer {token('lens1+clerk_test@example.com', 'Lens')}"},
            "final": {"Authorization": f"Bearer {token('final1+clerk_test@example.com', 'Final')}"}}


# ---------- overview / gap / submission detail ----------
@pytest.mark.parametrize("who", ["lens", "final"])
class TestUserEndpoints:
    def test_overview(self, users, who):
        r = api("GET", "/overview", users[who])
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["history"], list) and isinstance(d["headline"]["total"], (int, float))
        assert "lessons_open" in d and "next_unlock" in d
        for h in d["history"]:
            assert "stage_log" not in h and "structure" not in h

    def test_gap(self, users, who):
        r = api("GET", "/gap", users[who])
        assert r.status_code == 200
        d = r.json()
        assert "rows" in d and "extras" in d and isinstance(d["submissions_scanned"], int)

    def test_submission_detail_has_structure(self, users, who):
        d = api("GET", "/overview", users[who]).json()
        sid = d["latest_submission_id"]
        if not sid:
            pytest.skip("no done submission")
        r = api("GET", f"/submissions/{sid}", users[who])
        assert r.status_code == 200
        s = r.json()
        assert isinstance(s["structure"], dict)
        assert "routes" in s["structure"] and "models" in s["structure"]
        assert "stage_log" in s and "headline" in s and "skill_evidence" not in s
        assert s["headline"]["total"] == d["headline"]["total"]
        rp = api("GET", f"/submissions/{sid}?plain=1", users[who])
        assert rp.status_code == 200
        assert all(f.get("problem") for f in rp.json()["findings"])


def test_final_gap_has_code_proofs(users):
    d = api("GET", "/gap", users["final"]).json()
    code = [r for r in d["rows"] + d["extras"] if r.get("source") == "code"]
    assert code, f"no code proofs: {d}"


def test_public_demo_student():
    r = api("GET", "/public/demo-student")
    assert r.status_code == 200
    d = r.json()
    assert d["score"] == 84.3
    assert d["learning"] and d["milestones"]


def test_health():
    r = api("GET", "/health")
    assert r.status_code == 200 and r.json() == {"ok": True}


# ---------- stale-running guard on startup ----------
def test_stale_running_guard():
    db = MongoClient(MONGO_URL)[DB_NAME]
    fresh_id, old_id = "TEST_" + uuid.uuid4().hex[:8], "TEST_" + uuid.uuid4().hex[:8]
    now = datetime.now(timezone.utc)
    base = {"user_id": "TEST_stale_guard_user", "contract_id": "c1", "status": "running", "stage": "queued", "stage_log": [], "findings": [], "checks": []}
    db.submissions.insert_many([{**base, "id": fresh_id, "created_at": now.isoformat()},
                                {**base, "id": old_id, "created_at": (now - timedelta(minutes=10)).isoformat()}])
    try:
        subprocess.run(["sudo", "supervisorctl", "restart", "backend"], check=True, capture_output=True, timeout=60)
        for _ in range(40):
            try:
                if requests.get(f"{BASE_URL}/api/health", timeout=5).status_code == 200:
                    break
            except Exception:
                pass
            time.sleep(1)
        time.sleep(2)
        fresh = db.submissions.find_one({"id": fresh_id})
        old = db.submissions.find_one({"id": old_id})
        assert fresh["status"] == "running", fresh
        assert old["status"] == "failed" and "restarted" in old.get("error", ""), old
    finally:
        db.submissions.delete_many({"id": {"$in": [fresh_id, old_id]}})
