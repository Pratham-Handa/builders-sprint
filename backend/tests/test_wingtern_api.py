# Wingtern backend regression tests: auth, onboarding, overview/gap, submission pipeline, hints, viva, linkedin, public profile.
# Tokens: generated via /app/memory/ctok.py into /tmp/tok_<name> (TOK_A = fresh user tbe1, TOK_B = isolation user tbe2).
import os
import time
import zlib
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
TOK_A = open(os.environ.get("TOK_A_FILE", "/tmp/tok_tbe1")).read().strip()
TOK_B = open(os.environ.get("TOK_B_FILE", "/tmp/tok_tbe2")).read().strip()
REPO = "https://github.com/tiangolo/full-stack-fastapi-template"
S = {}


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


def get(path, tok=TOK_A, **kw):
    return requests.get(f"{BASE_URL}/api{path}", headers=H(tok) if tok else {}, timeout=60, **kw)


def post(path, json=None, tok=TOK_A, **kw):
    return requests.post(f"{BASE_URL}/api{path}", json=json, headers=H(tok) if tok else {}, timeout=120, **kw)


def put(path, json=None, tok=TOK_A):
    return requests.put(f"{BASE_URL}/api{path}", json=json, headers=H(tok), timeout=60)


def make_pdf(text_lines):
    """Minimal valid single-page text PDF without external libs."""
    content = "BT /F1 11 Tf 50 780 Td 14 TL " + " ".join(f"({l}) Tj T*" for l in text_lines) + " ET"
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            f"<< /Length {len(content)} >>\nstream\n{content}\nendstream", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out, offs = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offs.append(len(out))
        out += f"{i} 0 obj\n{o}\nendobj\n".encode()
    x = len(out)
    out += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode() + b"".join(f"{o:010d} 00000 n \n".encode() for o in offs)
    out += f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF".encode()
    return out


# ---- auth ----
def test_unauth_401():
    for p in ["/me", "/overview", "/submissions/abc123"]:
        r = get(p, tok=None)
        assert r.status_code in (401, 403), (p, r.status_code)


def test_me_autocreate():
    r = get("/me")
    assert r.status_code == 200
    d = r.json()
    assert "_id" not in d and d["handle"] and d["user_id"]
    S["handle"] = d["handle"]
    assert get("/me", tok=TOK_B).status_code == 200


# ---- onboarding ----
def test_consent_validation():
    assert post("/onboarding/consent", {"age_confirmed": True, "privacy_accepted": False}).status_code == 400
    assert post("/onboarding/consent", {"age_confirmed": False, "privacy_accepted": True}).status_code == 400
    r = post("/onboarding/consent", {"age_confirmed": True, "privacy_accepted": True})
    assert r.status_code == 200 and r.json()["ok"] is True
    assert get("/me").json()["consent"]["age_confirmed"] is True


def test_resume_pdf_and_garbage():
    pdf = make_pdf(["Tbeone Test - B.Tech Computer Science, IIT Bombay, 2027",
                    "Skills: Python, FastAPI, React, MongoDB, Docker, JavaScript",
                    "Projects: built a REST API for a tiffin delivery service using FastAPI and MongoDB"])
    r = requests.post(f"{BASE_URL}/api/onboarding/resume", headers=H(TOK_A), files={"file": ("cv.pdf", pdf, "application/pdf")}, timeout=90)
    assert r.status_code == 200, r.text
    d = r.json()
    print("RESUME:", d)
    assert "Python" in d["claimed_skills"]
    assert "discarded" in d["note"]
    g = requests.post(f"{BASE_URL}/api/onboarding/resume", headers=H(TOK_A), files={"file": ("x.pdf", b"not a pdf at all", "application/pdf")}, timeout=30)
    assert g.status_code == 422
    t = requests.post(f"{BASE_URL}/api/onboarding/resume", headers=H(TOK_A), files={"file": ("x.txt", b"hello world " * 20, "text/plain")}, timeout=30)
    assert t.status_code == 422


def test_details_normalize_and_github():
    r = put("/onboarding/details", {"degree": "B.Tech CSE", "university": "TEST_Uni", "grad_year": 2027,
                                    "claimed_skills": ["python", "react", "mongo", "Kubernetes", "python"], "github_username": "tiangolo"})
    assert r.status_code == 200, r.text
    d = r.json()
    print("GITHUB:", d["github"])
    assert "ok" in d["github"]
    me = get("/me").json()
    assert me["claimed_skills"] == ["Python", "React", "MongoDB", "Kubernetes"]
    assert put("/onboarding/details", {"degree": "x", "university": "y", "github_username": "bad name!"}).status_code == 400
    # restore valid
    put("/onboarding/details", {"degree": "B.Tech CSE", "university": "TEST_Uni", "claimed_skills": ["python", "react", "mongo", "Kubernetes"], "github_username": "tiangolo"})


def test_sparks_and_set_spark():
    r = get("/sparks")
    assert r.status_code == 200 and len(r.json()) >= 8
    # submissions blocked before onboarded
    assert post("/submissions", {"contract_id": "c1", "repo_url": REPO}).status_code == 400
    r = put("/spark", {"title": "Tiffin delivery tracker", "description": "TEST spark", "custom": False})
    assert r.status_code == 200
    assert get("/me").json()["onboarded"] is True
    put("/onboarding/consent", None)  # noop guard
    post("/onboarding/consent", {"age_confirmed": True, "privacy_accepted": True}, tok=TOK_B)
    put("/onboarding/details", {"degree": "BCA", "university": "TEST_B"}, tok=TOK_B)
    put("/spark", {"title": "Kirana ledger", "custom": True}, tok=TOK_B)


def test_overview_and_gap():
    d = get("/overview").json()
    act = [c for c in d["contracts"] if c["state"] == "active"]
    assert len(act) == 1 and d["active_contract"] == act[0]["id"]
    for c in d["contracts"]:
        assert 3 <= len(c["checks"]) <= 5, c["id"]
    g = get("/gap").json()
    statuses = {r["skill"]: r["status"] for r in g["rows"]}
    print("GAP:", statuses)
    assert statuses["Kubernetes"] == "not_checkable"
    assert set(statuses.values()) <= {"proven", "unproven", "not_checkable"}


# ---- submissions ----
def test_invalid_url_400():
    assert post("/submissions", {"contract_id": "c1", "repo_url": "https://gitlab.com/a/b"}).status_code == 400
    assert post("/submissions", {"contract_id": "zz", "repo_url": REPO}).status_code == 404


def test_nonexistent_repo_fails():
    r = post("/submissions", {"contract_id": "c1", "repo_url": "https://github.com/nonexistent-zzz/nope-zzz"}, tok=TOK_B)
    assert r.status_code == 200
    sid = r.json()["id"]
    for _ in range(30):
        s = get(f"/submissions/{sid}", tok=TOK_B).json()
        if s["status"] != "running":
            break
        time.sleep(2)
    print("FAILED SUB:", s["status"], s.get("error"))
    assert s["status"] == "failed" and "not found" in s["error"].lower()


def test_submit_409_and_complete():
    r = post("/submissions", {"contract_id": "c1", "repo_url": REPO})
    assert r.status_code == 200, r.text
    sid = r.json()["id"]
    S["sid"] = sid
    r2 = post("/submissions", {"contract_id": "c1", "repo_url": REPO})
    assert r2.status_code == 409
    # isolation
    assert get(f"/submissions/{sid}", tok=TOK_B).status_code == 404
    stages = []
    for _ in range(80):
        s = get(f"/submissions/{sid}").json()
        if not stages or stages[-1] != s["stage"]:
            stages.append(s["stage"])
        if s["status"] != "running":
            break
        time.sleep(3)
    print("STAGES:", stages, "STATUS:", s["status"], s.get("error"))
    assert s["status"] == "done"
    assert "_id" not in s and "user_id" not in s
    assert len(s["findings"]) > 0
    for f in s["findings"]:
        for k in ("file", "line_start", "snippet", "confidence", "verified"):
            assert k in f
        for k in ("fix", "explanation", "nudge"):
            assert k not in f, k
    sc = s["score"]
    print("SCORE:", sc, "headline:", s["headline"], "next:", s["next_unlock"])
    assert sc["verified"] is False and sc["total"] <= 60
    assert sc["capped"] == (sc["code_total"] > 60)
    assert len(s["viva"]["questions"]) >= 3
    S["sub"] = s


def test_hints():
    s = S["sub"]
    f1, f2 = s["findings"][0]["id"], s["findings"][-1]["id"]
    base = s["score"]["total"]
    r = post(f"/submissions/{S['sid']}/hint", {"finding_id": f1, "level": 3}).json()
    assert r["skipped_ladder"] is True and r["penalty"] == 2
    assert r["score"]["hint_penalty"] == 2
    assert r["score"]["total"] == round(max(0, base - 2), 1)
    g = next(x for x in r["findings"] if x["id"] == f1)
    assert "fix" in g and "nudge" not in g
    # repeat level 3 doesn't double-charge
    r = post(f"/submissions/{S['sid']}/hint", {"finding_id": f1, "level": 3}).json()
    assert r["score"]["hint_penalty"] == 2
    if f2 != f1:
        post(f"/submissions/{S['sid']}/hint", {"finding_id": f2, "level": 1})
        post(f"/submissions/{S['sid']}/hint", {"finding_id": f2, "level": 2})
        r = post(f"/submissions/{S['sid']}/hint", {"finding_id": f2, "level": 3}).json()
        assert r["skipped_ladder"] is False and r["score"]["hint_penalty"] == 2
    assert post(f"/submissions/{S['sid']}/hint", {"finding_id": "f999", "level": 1}).status_code == 404
    assert post(f"/submissions/{S['sid']}/hint", {"finding_id": f1, "level": 4}).status_code == 422
    # reveal all for answer-building
    for f in s["findings"]:
        for lv in (1, 2):
            post(f"/submissions/{S['sid']}/hint", {"finding_id": f["id"], "level": lv})
    S["sub"] = get(f"/submissions/{S['sid']}").json()


def test_linkedin_409_before_verified():
    assert post(f"/submissions/{S['sid']}/linkedin").status_code == 409


def good_answer(q, findings):
    f = next((x for x in findings if x["id"] == q.get("finding_id")), None)
    if not f:
        return None
    return (f"In {q['file']} around line {q['line']}, the issue is: {f['title']}. {f['explanation']} "
            f"To answer the question directly: {f.get('fix','')} I would apply this change, keep the rest of the handler the same, and add a test "
            f"that proves the failure mode no longer happens in production.")


def test_viva_flow():
    s = S["sub"]
    qs = s["viva"]["questions"]
    sid = S["sid"]
    q1 = qs[0]
    assert post(f"/submissions/{sid}/viva/answer", {"question_id": q1["id"], "answer": "idk bro"}).status_code == 400
    r = post(f"/submissions/{sid}/viva/answer", {"question_id": q1["id"], "answer": "bananas are yellow and the moon is cheese okay"})
    assert r.status_code == 200, r.text
    low = next(q for q in r.json()["viva"]["questions"] if q["id"] == q1["id"])["grade"]["score"]
    print("NONSENSE SCORE:", low)
    assert low < 0.4
    scores = {}
    for q in qs:
        ans = good_answer(q, s["findings"]) or ("When a request comes in, the router matches the path, FastAPI validates the body with the Pydantic model, "
                                               "the dependency injects the DB session and current user, the handler queries the database and returns the response model.")
        r = post(f"/submissions/{sid}/viva/answer", {"question_id": q["id"], "answer": ans})
        assert r.status_code == 200, r.text
        d = r.json()
        scores[q["id"]] = next(x for x in d["viva"]["questions"] if x["id"] == q["id"])["grade"]["score"]
    print("GOOD SCORES:", scores, "VIVA:", {k: v for k, v in d["viva"].items() if k != "questions"}, "SCORE:", d["score"])
    r3 = post(f"/submissions/{sid}/viva/answer", {"question_id": q1["id"], "answer": "a third attempt answer here"})
    assert r3.status_code == 409
    assert d["viva"]["complete"] is True
    assert d["viva"]["passed"] == (d["viva"]["avg"] >= 0.6)
    S["passed"] = d["viva"]["passed"]
    if d["viva"]["passed"]:
        assert d["score"]["verified"] is True and d["score"]["capped"] is False and d["score"]["pillars"]["viva"] > 0


def test_linkedin_and_public_profile():
    sid = S["sid"]
    handle = S["handle"]
    assert requests.get(f"{BASE_URL}/api/public/{handle}", timeout=30).status_code == 404
    assert requests.get(f"{BASE_URL}/api/public/no-such-handle-zzz", timeout=30).status_code == 404
    if not S.get("passed"):
        pytest.skip("viva not passed")
    r = post(f"/submissions/{sid}/linkedin")
    assert r.status_code == 200 and len(r.json()["draft"]) > 100
    print("LINKEDIN:", r.json()["draft"][:300])
    r = post("/profile/publish", {"public": True})
    assert r.status_code == 200 and r.json()["handle"] == handle
    pub = requests.get(f"{BASE_URL}/api/public/{handle}", timeout=30)
    assert pub.status_code == 200
    txt = pub.text
    d = pub.json()
    print("PUBLIC:", d)
    assert d["name"] and d["university"] == "TEST_Uni" and d["score"] > 0 and len(d["milestones"]) == 1
    assert "@" not in txt and "email" not in txt and "user_id" not in txt
    post("/profile/publish", {"public": False})
    assert requests.get(f"{BASE_URL}/api/public/{handle}", timeout=30).status_code == 404


def test_publish_without_verified_milestone():
    # spec: public page only after >=1 verified milestone. User B has none.
    r = post("/profile/publish", {"public": True}, tok=TOK_B)
    h = r.json().get("handle")
    pub = requests.get(f"{BASE_URL}/api/public/{h}", timeout=30)
    post("/profile/publish", {"public": False}, tok=TOK_B)
    print("PUBLISH-UNVERIFIED:", r.status_code, pub.status_code, pub.text[:200])
    assert r.status_code in (400, 409) or pub.status_code == 404, "backend allows publishing with zero verified milestones"


# ---- known gaps (regression checks for main agent fixes) ----
def _fresh_tok(name):
    import subprocess
    email = f"{name}{int(time.time())}+clerk_test@example.com"
    return subprocess.run(["python", "/app/memory/ctok.py", email, "Tfresh"], capture_output=True, text=True).stdout.strip()


def test_spark_requires_consent():
    tok = _fresh_tok("tsparkgate")
    get("/me", tok=tok)
    r = put("/spark", {"title": "Bypass consent gate"}, tok=tok)
    me = get("/me", tok=tok).json()
    assert not (r.status_code == 200 and me["onboarded"] and not me["consent"]), "PUT /api/spark marks onboarded without consent/details"


def test_first_request_race_no_500():
    from concurrent.futures import ThreadPoolExecutor
    tok = _fresh_tok("trace")
    with ThreadPoolExecutor(6) as ex:
        codes = list(ex.map(lambda p: get(p, tok=tok).status_code, ["/me", "/overview", "/me", "/gap", "/overview", "/me"]))
    assert all(c == 200 for c in codes), codes
