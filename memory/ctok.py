import os, json, urllib.request, sys
from dotenv import load_dotenv; load_dotenv("/app/backend/.env")
SK = os.environ["CLERK_SECRET_KEY"]
def bapi(path, body, method="POST"):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, data=json.dumps(body).encode() if body is not None else None, method=method,
        headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json", "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))
email = sys.argv[1]
try:
    users = bapi("/users?email_address=" + email.replace("+","%2B"), None, "GET")
    user = users[0] if users else None
except Exception: user=None
if not user:
    user = bapi("/users", {"email_address": [email], "password": "Test-pass-12345!", "skip_password_checks": True, "first_name": sys.argv[2], "last_name": "Test"})
session = bapi("/sessions", {"user_id": user["id"]})
print(bapi(f"/sessions/{session['id']}/tokens", {"expires_in_seconds": 3000})["jwt"])
if len(sys.argv)>3:
    print(bapi("/sign_in_tokens", {"user_id": user["id"], "expires_in_seconds": 3000})["token"], file=sys.stderr)
