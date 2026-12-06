# Helper: onboard fresh test users and start ONE real review (rr1) for the re-run flow
import os, sys, json, requests
BASE = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/")
def tok(u): return open(f"/tmp/tok_{u}.txt").read().split()[0]
def H(u): return {"Authorization": f"Bearer {tok(u)}"}
for u in ["rem1", "org3", "rr1"]:
    me = requests.get(f"{BASE}/api/me", headers=H(u)).json() if True else None
    print(u, "me:", str(me)[:150])
    print(requests.post(f"{BASE}/api/onboarding/consent", headers=H(u), json={"age_confirmed": True, "privacy_accepted": True}).status_code)
    print(requests.put(f"{BASE}/api/onboarding/details", headers=H(u), json={"degree": "B.Tech", "university": "TEST_Uni", "grad_year": 2027, "claimed_skills": ["Python", "FastAPI"]}).status_code)
    r = requests.put(f"{BASE}/api/spark", headers=H(u), json={"title": "TEST_spark idea", "description": "A small API for tracking cricket scores for my college team", "custom": True})
    print(r.status_code, r.text[:200])
if len(sys.argv) > 1 and sys.argv[1] == "submit":
    r = requests.post(f"{BASE}/api/submissions", headers=H("rr1"), json={"contract_id": "c1", "repo_url": "https://github.com/testdrivenio/fastapi-crud-async"})
    print("submit", r.status_code, r.text)
    r2 = requests.post(f"{BASE}/api/submissions", headers=H("rr1"), json={"contract_id": "c1", "repo_url": "https://github.com/testdrivenio/fastapi-crud-async"})
    print("second submit while running (expect 409)", r2.status_code, r2.text)
