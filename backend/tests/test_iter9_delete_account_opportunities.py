# Iteration 9: DELETE /api/account (Clerk + Mongo purge) and GET /api/opportunities
import os, subprocess, json, urllib.request, urllib.error
import pytest, requests
from dotenv import dotenv_values
from pymongo import MongoClient

FE = dotenv_values("/app/frontend/.env")
BE = dotenv_values("/app/backend/.env")
BASE_URL = FE["REACT_APP_BACKEND_URL"].rstrip("/")
API = BASE_URL + "/api"
DB = MongoClient(BE["MONGO_URL"])[BE["DB_NAME"]]
DEL1 = "del1+clerk_test@example.com"


def ctok(email, name):
    out = subprocess.run(["python3", "/app/memory/ctok.py", email, name], capture_output=True, text=True, timeout=60)
    return out.stdout.strip().splitlines()[0]


def clerk_users(email):
    req = urllib.request.Request("https://api.clerk.com/v1/users?email_address=" + email.replace("+", "%2B").replace("@", "%40"),
                                 headers={"Authorization": "Bearer " + BE["CLERK_SECRET_KEY"], "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


def H(t):
    return {"Authorization": f"Bearer {t}"}


def counts(uid, owned):
    return {
        "profiles": DB.profiles.count_documents({"user_id": uid}),
        "submissions": DB.submissions.count_documents({"user_id": uid}),
        "lesson_progress": DB.lesson_progress.count_documents({"user_id": uid}),
        "events": DB.events.count_documents({"owner_id": uid}),
        "event_attendees": DB.event_attendees.count_documents({"$or": [{"user_id": uid}, {"event_id": {"$in": owned}}]}),
        "event_seen": DB.event_seen.count_documents({"user_id": uid}),
    }


state = {}


# ---- Delete account (backend) ----
class TestDeleteAccount:
    def test_01_no_token_401(self):
        r = requests.delete(f"{API}/account")
        assert r.status_code == 401, r.text

    def test_02_setup_user_with_data(self):
        tok = ctok(DEL1, "DelOne")
        state["tok"] = tok
        me = requests.get(f"{API}/me", headers=H(tok)).json()
        uid = me["user_id"]; state["uid"] = uid
        assert requests.post(f"{API}/onboarding/consent", json={"age_confirmed": True, "privacy_accepted": True}, headers=H(tok)).status_code == 200
        r = requests.put(f"{API}/onboarding/details", json={"degree": "B.Tech", "university": "TEST_Uni", "grad_year": 2027, "claimed_skills": ["Python", "React"]}, headers=H(tok))
        assert r.status_code == 200, r.text
        r = requests.put(f"{API}/spark", json={"title": "TEST_spark", "description": "x", "custom": True}, headers=H(tok))
        assert r.status_code == 200, r.text
        r = requests.post(f"{API}/demo/load", headers=H(tok)); assert r.status_code == 200, r.text
        r = requests.post(f"{API}/events", json={"title": "TEST_del1 event", "skills": ["Python"]}, headers=H(tok)); assert r.status_code == 200, r.text
        eid = r.json()["id"]; state["eid"] = eid
        requests.post(f"{API}/events/{eid}/status", json={"published": True}, headers=H(tok))
        r = requests.post(f"{API}/events/{eid}/attend", headers=H(tok)); assert r.json().get("attending") is True
        r = requests.post(f"{API}/events/sample-meetup/attend", headers=H(tok)); assert r.json().get("attending") is True
        r = requests.post(f"{API}/events/for-me/read", headers=H(tok)); assert r.status_code == 200, r.text
        r = requests.post(f"{API}/learn/lesson", json={"concept": "Input validation", "interest": "Cricket", "depth": "quick"}, headers=H(tok), timeout=150)
        assert r.status_code == 200, r.text
        r = requests.post(f"{API}/learn/progress", json={"concept": "Input validation", "interest": "Cricket", "depth": "quick", "state": "done"}, headers=H(tok))
        print("progress", r.status_code, r.text[:200])
        c = counts(uid, [eid]); state["before"] = c
        print("before", c)
        for k in ("profiles", "submissions", "lesson_progress", "events", "event_attendees"):
            assert c[k] >= 1, k

    def test_03_delete(self):
        demo_before = DB.event_attendees.count_documents({"event_id": "sample-meetup", "user_id": "demo-student"})
        r = requests.delete(f"{API}/account", headers=H(state["tok"]), timeout=30)
        assert r.status_code == 200, r.text
        assert r.json() == {"deleted": True}
        c = counts(state["uid"], [state["eid"]]); print("after", c)
        assert all(v == 0 for v in c.values()), c
        assert clerk_users(DEL1) == []
        assert DB.event_attendees.count_documents({"event_id": "sample-meetup", "user_id": "demo-student"}) == demo_before == 1
        assert DB.submissions.count_documents({"id": "demo-seed-sub"}) == 1

    def test_04_demo_untouched(self):
        r = requests.get(f"{API}/public/demo-student"); assert r.status_code == 200
        print("demo public keys", list(r.json().keys()))
        assert "84.3" in r.text
        ids = [e["id"] for e in requests.get(f"{API}/events").json()]
        assert "sample-meetup" in ids and state["eid"] not in ids

    def test_05_old_jwt_after_delete(self):
        r = requests.get(f"{API}/me", headers=H(state["tok"]))
        print("old jwt /me ->", r.status_code, r.text[:200])
        recreated = DB.profiles.count_documents({"user_id": state["uid"]})
        print("profile recreated:", recreated)
        r2 = requests.delete(f"{API}/account", headers=H(state["tok"]))
        print("old jwt DELETE again ->", r2.status_code, r2.text[:200])
        assert r.status_code < 500 and r2.status_code < 500
        state["recreated"] = recreated


# ---- Opportunities ----
class TestOpportunities:
    def test_anon(self):
        d = requests.get(f"{API}/opportunities").json()
        assert d["types"] == ["internship", "job", "hackathon", "scholarship"]
        assert len(d["items"]) == 8
        for o in d["items"]:
            for k in ("id", "type", "title", "company", "location", "pay", "deadline", "skills", "about", "matched", "missing"):
                assert k in o
            assert o["sample"] is True and o["matched"] == [] and o["signed_in"] is False and o["verified"] is False
        assert sum(o["type"] == "internship" for o in d["items"]) == 4
        assert sum(o["type"] == "hackathon" for o in d["items"]) == 1

    def test_lens1_verified(self):
        tok = ctok("lens1+clerk_test@example.com", "Lens")
        d = requests.get(f"{API}/opportunities", headers=H(tok)).json()
        items = d["items"]
        assert all(o["signed_in"] and o["verified"] for o in items)
        op1 = next(o for o in items if o["id"] == "op-1")
        print("op-1 matched", op1["matched"], "missing", op1["missing"])
        assert set(op1["matched"]) == {"Python", "FastAPI", "SQL"}
        lens = [len(o["matched"]) for o in items]
        assert lens == sorted(lens, reverse=True)
        print([(o["id"], o["matched"], o["missing"]) for o in items])

    def test_bad_token_treated_anon(self):
        r = requests.get(f"{API}/opportunities", headers=H("garbage"))
        assert r.status_code == 200 and r.json()["items"][0]["signed_in"] is False
