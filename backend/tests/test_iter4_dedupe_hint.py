# Iteration 4: detector/help on checks, plain titles, hint no-penalty, pipeline dedupe/grounding unit tests
import os, sys, subprocess, re
import pytest, requests

sys.path.insert(0, "/app/backend")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL"):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
SID = "440becdd25d2"


@pytest.fixture(scope="module")
def client():
    out = subprocess.run(["python3", "/app/memory/ctok.py", "lens1+clerk_test@example.com", "Lens"], capture_output=True, text=True, timeout=60)
    tok = out.stdout.strip().splitlines()[0] if out.stdout.strip() else None
    if not tok:
        pytest.skip("no token")
    s = requests.Session()
    s.headers["Authorization"] = f"Bearer {tok}"
    return s


@pytest.fixture(scope="module")
def sub(client):
    r = client.get(f"{BASE_URL}/api/submissions/{SID}", timeout=60)
    assert r.status_code == 200, r.text
    return r.json()


# Checks: detector + help
def test_checks_have_detector_and_help(sub):
    assert sub["checks"]
    for c in sub["checks"]:
        assert isinstance(c.get("detector"), str) and c["detector"]
        assert isinstance(c.get("help"), list) and len(c["help"]) == 3 and all(isinstance(x, str) and x for x in c["help"])


# Plain titles
def test_plain_titles(sub):
    titles = [f["title"] for f in sub["findings"]]
    print(titles)
    for t in titles:
        assert "crud.create_item" not in t and "read_items" not in t
        assert not re.search(r"\w+\.\w+\(|\w+_\w+", t), t
    joined = " | ".join(titles)
    for exp in ["No limit on how many rows one request can fetch", "Anyone can create accounts without logging in", "A helper function nobody uses"]:
        assert exp in joined


# Hint no penalty
def test_hint_no_penalty(client, sub):
    before = sub.get("score", {}).get("hint_penalty", sub.get("hint_penalty", 0))
    fid = next((f["id"] for f in sub["findings"] if 3 not in f.get("hints_seen", [])), sub["findings"][0]["id"])
    r = client.post(f"{BASE_URL}/api/submissions/{SID}/hint", json={"finding_id": fid, "level": 3}, timeout=60)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["penalty"] == 0 and d["skipped_ladder"] is False
    assert d["score"]["hint_penalty"] == 0 == before


# pipeline.dedupe
def _f(rev, title, conf, line=10, file="app/main.py"):
    return {"reviewer": rev, "file": file, "line_start": line, "line_end": line + 2, "title": title, "confidence": conf}


def test_dedupe_cross_reviewer_collapse():
    from pipeline import dedupe
    out = dedupe([_f("hygiene", "Anyone can delete notes without logging in", 0.7, 52),
                  _f("production", "Anyone can delete notes without login check", 0.9, 54)])
    assert len(out) == 1 and out[0]["confidence"] == 0.9 and out[0]["reviewer"] == "production" and out[0]["id"] == "f1"


def test_dedupe_different_titles_stay():
    from pipeline import dedupe
    out = dedupe([_f("hygiene", "Passwords stored without hashing", 0.8, 10),
                  _f("production", "No pagination limit on list endpoint", 0.8, 12)])
    assert len(out) == 2


def test_dedupe_far_lines_or_other_file_stay():
    from pipeline import dedupe
    assert len(dedupe([_f("hygiene", "Anyone can delete notes", 0.8, 10), _f("production", "Anyone can delete notes", 0.8, 15)])) == 2
    assert len(dedupe([_f("hygiene", "Anyone can delete notes", 0.8, 10), _f("production", "Anyone can delete notes", 0.8, 10, "app/b.py")])) == 2


def test_ground_findings_confidence_floor():
    from pipeline import ground_findings
    files = {"app/main.py": "\n".join(f"line {i}" for i in range(1, 41))}
    raw = [{"file": "app/main.py", "line_start": 5, "line_end": 6, "title": "low", "confidence": 0.35, "quote": "line 5"},
           {"file": "app/main.py", "line_start": 5, "line_end": 6, "title": "hi", "confidence": 0.8, "quote": "line 5"},
           {"file": "app/main.py", "line_start": 5, "title": "badquote", "confidence": 0.6, "quote": "nonexistent text"},
           {"file": "app/main.py", "line_start": 5, "title": "noquote", "confidence": 0.45}]
    kept, dropped = ground_findings("hygiene", raw, files, None)
    titles = [k["title"] for k in kept]
    print(titles, dropped)
    assert titles == ["hi"] and dropped == 3
