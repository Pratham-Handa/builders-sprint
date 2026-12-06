# Helper: poll rr1 submission, tick findings, start a single re-run, check rerun payload
import sys, time, json, requests
BASE = open("/app/frontend/.env").read().split("REACT_APP_BACKEND_URL=")[1].split()[0].rstrip("/")
H = {"Authorization": f"Bearer {open('/tmp/tok_rr1.txt').read().split()[0]}"}
sid = sys.argv[1]
for _ in range(50):
    s = requests.get(f"{BASE}/api/submissions/{sid}", headers=H, timeout=60).json()
    if s.get("status") != "running":
        break
    time.sleep(5)
print("status", s.get("status"), s.get("stage"), s.get("error"))
print("score", s.get("score"))
print("findings", [(f["id"], f["reviewer"], f["file"], f["line_start"], f["title"]) for f in s.get("findings", [])])
print("rerun key present?", "rerun" in s, "next_unlock", s.get("next_unlock"))
if len(sys.argv) > 2 and sys.argv[2] == "rerun" and s.get("status") == "done":
    for f in s["findings"][:2]:
        print("tick", requests.post(f"{BASE}/api/submissions/{sid}/findings/{f['id']}/fixed", headers=H, json={"fixed": True}).json())
    r = requests.post(f"{BASE}/api/submissions", headers=H, json={"contract_id": s["contract_id"], "repo_url": s["repo_url"], "rerun_of": sid})
    print("rerun submit", r.status_code, r.text)
