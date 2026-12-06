# Iteration 10: delete-account tombstone (old JWT -> 401, no ghost profile) + opportunities ratio sort + regression
import subprocess, json, urllib.request
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

FE = dotenv_values("/app/frontend/.env")
BE = dotenv_values("/app/backend/.env")
API = FE["REACT_APP_BACKEND_URL"].rstrip("/") + "/api"
DB = MongoClient(BE["MONGO_URL"])[BE["DB_NAME"]]
DEL4 = "del4+clerk_test@example.com"
state = {}


def ctok(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.strip().splitlines()[0]


def clerk_users(email):
    req = urllib.request.Request("https://api.clerk.com/v1/users?email_address=" + email.replace("+", "%2B").replace("@", "%40"),
                                 headers={"Authorization": "Bearer " + BE["CLERK_SECRET_KEY"], "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


def H(t):
    return {"Authorization": f"Bearer {t}"}


# ---- Tombstone ----
class TestTombstone:
    def test_01_setup_and_delete(self):
        tok = ctok(DEL4, "Del4"); state["tok"] = tok
        uid = requests.get(f"{API}/me", headers=H(tok)).json()["user_id"]; state["uid"] = uid
        assert requests.post(f"{API}/onboarding/consent", json={"age_confirmed": True, "privacy_accepted": True}, headers=H(tok)).status_code == 200
        assert requests.put(f"{API}/onboarding/details", json={"degree": "B.Tech", "university": "TEST_Uni", "grad_year": 2027, "claimed_skills": ["Python"]}, headers=H(tok)).status_code == 200
        assert requests.put(f"{API}/spark", json={"title": "TEST_spark", "description": "x", "custom": True}, headers=H(tok)).status_code == 200
        r = requests.delete(f"{API}/account", headers=H(tok), timeout=30)
        assert r.status_code == 200 and r.json() == {"deleted": True}, r.text
        assert clerk_users(DEL4) == []
        assert DB.deleted_users.count_documents({"user_id": uid}) == 1

    def test_02_old_jwt_rejected(self):
        for path in ("/me", "/overview"):
            r = requests.get(f"{API}{path}", headers=H(state["tok"]))
            print(path, r.status_code, r.text[:150])
            assert r.status_code == 401, (path, r.text)
        assert DB.profiles.count_documents({"user_id": state["uid"]}) == 0

    def test_03_demo_intact(self):
        r = requests.get(f"{API}/public/demo-student"); assert r.status_code == 200 and "84.3" in r.text
        assert "sample-meetup" in [e["id"] for e in requests.get(f"{API}/events").json()]


# ---- Opportunities sort ----
class TestOppsSort:
    def test_ratio_sort_lens1(self):
        tok = ctok("lens1+clerk_test@example.com", "Lens")
        items = requests.get(f"{API}/opportunities", headers=H(tok)).json()["items"]
        ratios = [len(o["matched"]) / len(o["skills"]) for o in items]
        print([(o["id"], len(o["matched"]), len(o["skills"])) for o in items])
        assert ratios == sorted(ratios, reverse=True)
        full = [i for i, r in enumerate(ratios) if r == 1]
        part = [i for i, r in enumerate(ratios) if 0 < r < 1]
        assert full and part and max(full) < min(part)
        assert len(items) == 8

    def test_health(self):
        assert requests.get(f"{API}/health").status_code == 200
