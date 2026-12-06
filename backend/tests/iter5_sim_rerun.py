# Simulated re-run (LLM proxy down): rr1 demo sub A + synthetic re-run B (rerun_of=A) inserted directly; verifies decorate() rerun payload
import os, sys, copy, uuid, requests
from pymongo import MongoClient
from dotenv import load_dotenv
load_dotenv("/app/backend/.env")
BASE = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/")
H = {"Authorization": f"Bearer {open('/tmp/tok_rr1.txt').read().split()[0]}"}
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
mode = sys.argv[1]
if mode == "create":
    a = requests.post(f"{BASE}/api/demo/load", headers=H).json()["id"]
    A = requests.get(f"{BASE}/api/submissions/{a}", headers=H).json()
    fids = [f["id"] for f in A["findings"]]
    for fid in fids[:2]:
        print("tick", requests.post(f"{BASE}/api/submissions/{a}/findings/{fid}/fixed", headers=H, json={"fixed": True}).json())
    doc = db.submissions.find_one({"id": a}, {"_id": 0})
    b = copy.deepcopy(doc)
    b["id"] = "test" + uuid.uuid4().hex[:8]
    b["rerun_of"] = a
    b.pop("demo", None)
    b["findings"] = [dict(f, fixed=False) for f in doc["findings"][1:]]  # first one resolved, second still there (ticked)
    b["findings"].append({**doc["findings"][0], "id": "f99", "file": "TEST_new_file.py", "line_start": 1, "title": "TEST_new problem appeared"})
    b["score"] = dict(doc["score"], total=round(doc["score"]["total"] + 3.5, 1))
    db.submissions.insert_one(dict(b))
    print("A", a, "B", b["id"])
    g = requests.get(f"{BASE}/api/submissions/{b['id']}", headers=H).json()
    r = g.get("rerun")
    print("rerun", {k: r[k] for k in ("prev_total", "total", "delta")} if r else None)
    print("resolved", r and r["resolved"]); print("still(ticked?)", r and r["still_open"][:2]); print("new", r and r["new_issues"])
else:
    sid = sys.argv[2]
    print("deleted", db.submissions.delete_one({"id": sid, "user_id": {"$exists": True}, "rerun_of": {"$exists": True}}).deleted_count)
