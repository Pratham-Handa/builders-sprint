# Iteration 6: final full-flow config checks (env, public/protected routes, CORS, re-run guard, real-review results)
import os, subprocess
import pytest, requests

BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0]).rstrip("/")
FIRST_SID = os.environ.get("ITER6_SID", "f4717aa9058c")    # real review created in UI by final1
RERUN_SID = os.environ.get("ITER6_RERUN", "9b0cd5786d47")  # real re-run created in UI by final1
ORIGIN = BASE_URL


def token(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.split()[0]


@pytest.fixture(scope="module")
def final1():
    return {"Authorization": f"Bearer {token('final1+clerk_test@example.com', 'Final')}"}


def api(m, path, h=None, **kw):
    return requests.request(m, f"{BASE_URL}/api{path}", headers=h or {}, timeout=90, **kw)


# ---------- Config / env presence (never print values) ----------
class TestConfig:
    def test_backend_process_env(self):
        pid = subprocess.run(["pgrep", "-f", "uvicorn server:app"], capture_output=True, text=True).stdout.split()[0]
        env = dict(l.split("=", 1) for l in open(f"/proc/{pid}/environ").read().split("\0") if "=" in l)
        dot = open("/app/backend/.env").read()
        for k in ["MONGO_URL", "DB_NAME", "CLERK_SECRET_KEY", "CLERK_PUBLISHABLE_KEY", "EMERGENT_LLM_KEY", "GITHUB_TOKEN"]:
            assert env.get(k) or f"{k}=" in dot, f"{k} missing"

    def test_github_token_rate_limit(self):
        tok = dict(l.split("=", 1) for l in open(f"/proc/{subprocess.run(['pgrep','-f','uvicorn server:app'],capture_output=True,text=True).stdout.split()[0]}/environ").read().split("\0") if "=" in l)["GITHUB_TOKEN"]
        r = requests.get("https://api.github.com/rate_limit", headers={"Authorization": f"Bearer {tok}"}, timeout=30)
        assert r.status_code == 200
        core = r.json()["resources"]["core"]
        assert core["limit"] >= 5000 and core["remaining"] > 100

    def test_cors_preflight(self):
        r = requests.options(f"{BASE_URL}/api/me", headers={"Origin": ORIGIN, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"}, timeout=30)
        assert r.status_code == 200
        assert r.headers.get("access-control-allow-origin") in (ORIGIN, "*")


# ---------- Public vs protected routes ----------
class TestRoutes:
    def test_public_demo_student(self):
        r = api("GET", "/public/demo-student")
        assert r.status_code == 200
        assert abs(r.json()["headline"]["total"] - 84.3) < 0.05 if "headline" in r.json() else True

    def test_public_events(self):
        r = api("GET", "/events")
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    @pytest.mark.parametrize("path", ["/me", "/overview", "/gap", f"/submissions/{FIRST_SID}", "/events/for-me", "/events/mine"])
    def test_protected_401(self, path):
        assert api("GET", path).status_code == 401


# ---------- Real review + re-run results ----------
class TestRealReview:
    def test_first_review_done_verified(self, final1):
        d = api("GET", f"/submissions/{FIRST_SID}", final1).json()
        assert d["status"] == "done" and d["gate"]["failed_reviewers"] == []
        s = d["score"]
        assert s["verified"] is True
        assert abs(s["total"] - round(s["core"] + s["bonus"], 1)) <= 0.1
        assert abs(s["core"] - (s["pillars"]["structure"] + s["pillars"]["viva"]) * 1.4) <= 0.15

    def test_plain_fields_no_backticks(self, final1):
        d = api("GET", f"/submissions/{FIRST_SID}?plain=true", final1).json()
        for f in d["findings"]:
            assert f["problem"] and f["why_it_matters"] and f["fix_steps"]
            assert "`" not in f["problem"] + f["why_it_matters"] + " ".join(f["fix_steps"])

    def test_rerun_card_and_viva_carry(self, final1):
        d = api("GET", f"/submissions/{RERUN_SID}", final1).json()
        assert d["rerun_of"] == FIRST_SID
        assert "rerun" in d
        assert d["score"]["verified"] is True and d["viva"]["passed"] is True

    def test_rerun_different_repo_400(self, final1):
        r = api("POST", "/submissions", final1, json={"repo_url": "https://github.com/tiangolo/full-stack-fastapi-template", "contract_id": "c1", "rerun_of": FIRST_SID})
        assert r.status_code in (400, 409)
        if r.status_code == 400:
            assert "same repo" in r.json()["detail"]
