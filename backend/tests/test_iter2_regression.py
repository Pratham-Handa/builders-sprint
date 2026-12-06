# Iteration 2 regression: get_profile race, spark consent gate, publish gate, starter removal, onboarding/github parsing.
# No LLM calls. Tokens: /tmp/tok_<name> via /app/memory/ctok.py; RACE/GATE fresh users, ASHA (unverified), TFE1 (verified).
import os
import concurrent.futures as cf
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
TS = open("/tmp/ts").read().strip()


def tok(name):
    p = f"/tmp/tok_{name}"
    if not os.path.exists(p):
        pytest.skip(f"missing token {p}")
    return open(p).read().strip()


def H(t):
    return {"Authorization": f"Bearer {t}"}


def api(method, path, t, **kw):
    return requests.request(method, f"{BASE_URL}/api{path}", headers=H(t), timeout=60, **kw)


# ---- get_profile race fix ----
def test_parallel_first_me_no_500():
    t = tok(f"i2race{TS}")
    with cf.ThreadPoolExecutor(6) as ex:
        rs = list(ex.map(lambda _: api("GET", "/me", t), range(6)))
    codes = [r.status_code for r in rs]
    assert codes == [200] * 6, codes
    assert len({r.json()["handle"] for r in rs}) == 1
    assert rs[0].json()["onboarded"] is False


# ---- spark consent gate ----
def test_spark_without_consent_403():
    t = tok(f"i2gate{TS}")
    r = api("PUT", "/spark", t, json={"title": ""})
    assert r.status_code == 403
    assert api("GET", "/me", t).json()["onboarded"] is False


def test_github_requires_consent_403():
    t = tok(f"i2gate{TS}")
    assert api("PUT", "/onboarding/github", t, json={"github": "tiangolo"}).status_code == 403


def test_spark_with_consent_but_no_details_403():
    t = tok(f"i2gate{TS}")
    assert api("POST", "/onboarding/consent", t, json={"age_confirmed": True, "privacy_accepted": True}).status_code == 200
    assert api("PUT", "/spark", t, json={"title": "x"}).status_code == 403


# ---- onboarding github parsing ----
@pytest.mark.parametrize("raw,expect", [("https://github.com/tiangolo", "tiangolo"), ("github.com/tiangolo/", "tiangolo"), ("@tiangolo", "tiangolo")])
def test_github_parse_ok(raw, expect):
    t = tok(f"i2gate{TS}")
    r = api("PUT", "/onboarding/github", t, json={"github": raw})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["ok"] is True and d["username"] == expect
    g = d["github"]
    assert "ok" in g
    if g["ok"]:
        assert g["repo_count"] > 0 and isinstance(g["languages"], dict) and isinstance(g["repos"], list)
    else:
        assert g["error"]
    assert api("GET", "/me", t).json()["github_username"] == expect


def test_github_invalid_400():
    t = tok(f"i2gate{TS}")
    assert api("PUT", "/onboarding/github", t, json={"github": "not a url!!"}).status_code == 400


def test_github_empty_clears():
    t = tok(f"i2gate{TS}")
    r = api("PUT", "/onboarding/github", t, json={"github": ""})
    assert r.status_code == 200 and r.json()["github"] is None
    me = api("GET", "/me", t).json()
    assert me["github_username"] is None and me["github_evidence"] is None


def test_details_then_spark_empty_title_onboards():
    t = tok(f"i2gate{TS}")
    r = api("PUT", "/onboarding/details", t, json={"degree": "TEST_BTech", "university": "TEST_Uni", "claimed_skills": ["python", "react"]})
    assert r.status_code == 200
    r = api("PUT", "/spark", t, json={"title": ""})
    assert r.status_code == 200
    me = api("GET", "/me", t).json()
    assert me["onboarded"] is True and me["spark"] is None
    assert "Python" in me["claimed_skills"]


# ---- starter removal ----
def test_overview_no_starter():
    t = tok(f"i2gate{TS}")
    d = api("GET", "/overview", t).json()
    ids = [c["id"] for c in d["contracts"]]
    assert ids == ["c1", "c2", "c3", "c4", "c5", "c6"]
    assert all("starter" not in c for c in d["contracts"])
    assert "starter" not in d and "starter_mission" not in d
    assert d["active_contract"] == "c1"


# ---- publish gate ----
def test_publish_without_verified_409():
    t = tok(f"i2gate{TS}")
    assert api("POST", "/profile/publish", t, json={"public": True}).status_code == 409
    assert api("POST", "/profile/publish", t, json={"public": False}).status_code == 200


def test_publish_with_verified_200():
    t = tok("tfe1")
    r = api("POST", "/profile/publish", t, json={"public": True})
    assert r.status_code == 200, r.text
    h = r.json()["handle"]
    pub = requests.get(f"{BASE_URL}/api/public/{h}", timeout=30)
    assert pub.status_code == 200 and len(pub.json()["milestones"]) >= 1
    assert "email" not in pub.json()
    assert api("POST", "/profile/publish", t, json={"public": False}).status_code == 200
