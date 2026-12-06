import asyncio
import io
import json
import logging
import os
import random
import re
import string
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import HTMLResponse, Response
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from analyzer import RepoError, fetch_repo, parse_repo_url, parse_structure  # noqa: E402
from clerk_auth import clerk_router, delete_clerk_user, require_user  # noqa: E402
from starlette.concurrency import run_in_threadpool  # noqa: E402
from contracts import CONTRACT_BY_ID, CONTRACTS, DETECTOR_HELP, INTERNSHIP_BENCHMARK, PILLAR_LABELS, SPARKS, UNVERIFIED_CAP, VIVA_PASS  # noqa: E402
from llm import llm_json, llm_text  # noqa: E402
import events as events_mod  # noqa: E402
import opportunities as opps_mod  # noqa: E402
import learn as learn_mod  # noqa: E402
from share import render_card, share_html  # noqa: E402
from viva import apply_block_pick, build_viva, eliminated, finalize, grade_why, public_viva, reset_viva, skip as skip_question  # noqa: E402
from pipeline import (compare_runs, aggregate, compute_score, evidence_from_structure,  # noqa: E402
                      next_unlock, normalize_skill, CHECKABLE, run_pipeline, viva_state)

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
logger = logging.getLogger(__name__)

INDEXES = {
    "profiles": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True), IndexModel([("handle", ASCENDING)], name="handle", unique=True)],
    "submissions": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
                    IndexModel([("owner_repo", ASCENDING)], name="owner_repo")],
    "events": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("owner_id", ASCENDING)], name="owner")],
    "event_attendees": [IndexModel([("event_id", ASCENDING), ("user_id", ASCENDING)], name="event_user", unique=True), IndexModel([("user_id", ASCENDING)], name="user")],
    "lessons": [IndexModel([("key", ASCENDING)], name="key", unique=True)],
    "lesson_progress": [IndexModel([("user_id", ASCENDING), ("key", ASCENDING)], name="user_key", unique=True)],
    "github_cache": [IndexModel([("username", ASCENDING)], name="username", unique=True)],
}


async def ensure_indexes():
    for coll, models in INDEXES.items():
        for m in models:
            try:
                await db[coll].create_indexes([m])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", coll, m.document["name"], exc)

app = FastAPI()
api = APIRouter(prefix="/api")
_tasks = set()


def now():
    return datetime.now(timezone.utc).isoformat()


def clerk_user(user_id):
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "wingtern"})
    r.raise_for_status()
    j = r.json()
    email = next((e["email_address"] for e in j.get("email_addresses", []) if e["id"] == j.get("primary_email_address_id")), None)
    name = " ".join(x for x in [j.get("first_name"), j.get("last_name")] if x) or (email.split("@")[0] if email else "Student")
    return name, email


async def get_profile(user: dict = Depends(require_user)):
    uid = user["user_id"]
    p = await db.profiles.find_one({"user_id": uid}, {"_id": 0})
    if p:
        return p
    if await db.deleted_users.find_one({"user_id": uid}, {"_id": 1}):
        raise HTTPException(401, "This account was deleted.")
    try:
        name, email = await asyncio.to_thread(clerk_user, uid)
    except Exception:
        name, email = "Student", None
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    handle = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:24] or "student"
    handle += "-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=4))
    p = {"user_id": uid, "name": name, "email": email, "handle": handle, "role": "admin" if (email or "").lower() in admins else "student",
         "consent": None, "degree": None, "university": None, "grad_year": None, "claimed_skills": [], "github_username": None,
         "github_evidence": None, "spark": None, "onboarded": False, "public": False, "created_at": now()}
    await db.profiles.update_one({"user_id": uid}, {"$setOnInsert": {k: v for k, v in p.items() if k != "user_id"}}, upsert=True)
    return await db.profiles.find_one({"user_id": uid}, {"_id": 0})


def public_sub(s, hide_user=True):
    s = {k: v for k, v in s.items() if k not in ("_id", "user_id", "skill_evidence")}
    out = []
    for f in s.get("findings", []):
        g = dict(f)
        g["problem"] = g.get("problem") or g.get("title")
        g["why_it_matters"] = g.get("why_it_matters") or g.get("explanation", "")
        g["fix_steps"] = g.get("fix_steps") or []
        out.append(g)
    s["findings"] = out
    detectors = {c["id"]: c["detector"] for c in CONTRACT_BY_ID[s["contract_id"]]["checks"]} if s.get("contract_id") in CONTRACT_BY_ID else {}
    s["checks"] = [{**c, "detector": c.get("detector") or detectors.get(c["id"]), "help": DETECTOR_HELP.get(c.get("detector") or detectors.get(c["id"]))} for c in s.get("checks", [])]
    if s.get("viva", {}).get("map") is not None:
        s["viva"] = public_viva(s["viva"])
    return s


# ---------- models ----------
class Consent(BaseModel):
    age_confirmed: bool
    privacy_accepted: bool


class Details(BaseModel):
    degree: str = Field(min_length=1, max_length=120)
    university: str = Field(min_length=1, max_length=160)
    grad_year: Optional[int] = None
    claimed_skills: List[str] = []


class GithubIn(BaseModel):
    github: str = Field(default="", max_length=200)


class SparkIn(BaseModel):
    title: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=400)
    custom: bool = False


class SubmitIn(BaseModel):
    contract_id: str
    repo_url: str
    rerun_of: Optional[str] = None


class FixedIn(BaseModel):
    fixed: bool


class HintIn(BaseModel):
    finding_id: str
    level: int = Field(ge=1, le=3)


class VivaIn(BaseModel):
    question_id: str
    action: str = Field(pattern="^(answer|hint|skip)$")
    block_id: Optional[str] = None
    answer: Optional[str] = Field(default=None, max_length=3000)


class PublishIn(BaseModel):
    public: bool


# ---------- onboarding ----------
@api.get("/me")
async def me(p: dict = Depends(get_profile)):
    return p


@api.post("/onboarding/consent")
async def consent(body: Consent, p: dict = Depends(get_profile)):
    if not (body.age_confirmed and body.privacy_accepted):
        raise HTTPException(400, "Both confirmations are required to continue.")
    c = {"age_confirmed": True, "privacy_accepted": True, "at": now(), "notice_version": "2026-12-v1"}
    await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"consent": c}})
    return {"ok": True}


RESUME_SYSTEM = ("Extract facts from a student's resume text. Output JSON: {\"name\":str,\"degree\":str,\"university\":str,\"grad_year\":int|null,"
                 "\"skills\":[technical skills the resume CLAIMS, max 25, short names like 'Python','React','MongoDB']}. Use empty strings if unknown. Never invent.")


@api.post("/onboarding/resume")
async def resume(file: UploadFile = File(...), p: dict = Depends(get_profile)):
    if not p.get("consent"):
        raise HTTPException(403, "Accept the privacy notice first.")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(413, "Resume must be under 5 MB.")
    try:
        from pypdf import PdfReader
        text = "\n".join((pg.extract_text() or "") for pg in PdfReader(io.BytesIO(data)).pages)[:12000]
    except Exception:
        raise HTTPException(422, "Could not read that PDF. Enter details manually instead.")
    del data
    if len(text.strip()) < 40:
        raise HTTPException(422, "This PDF has no readable text (maybe a scan). Enter details manually instead.")
    try:
        out = await llm_json(RESUME_SYSTEM, text)
    except Exception:
        raise HTTPException(503, "Resume reader is unavailable right now. Enter details manually instead.")
    skills = []
    for s in out.get("skills", [])[:25]:
        n = normalize_skill(str(s))
        if n and n not in skills:
            skills.append(n)
    return {"name": out.get("name", ""), "degree": out.get("degree", ""), "university": out.get("university", ""),
            "grad_year": out.get("grad_year"), "claimed_skills": skills, "note": "The PDF was read in memory and discarded."}


def fetch_github_profile(username):
    h = {"User-Agent": "wingtern", "Accept": "application/vnd.github+json"}
    if os.environ.get("GITHUB_TOKEN"):
        h["Authorization"] = f"Bearer {os.environ['GITHUB_TOKEN']}"
    try:
        r = requests.get(f"https://api.github.com/users/{username}/repos?per_page=100&sort=pushed", headers=h, timeout=15)
    except requests.RequestException:
        return {"ok": False, "error": "Could not reach GitHub."}
    if r.status_code == 404:
        return {"ok": False, "error": "GitHub user not found."}
    if r.status_code in (403, 429):
        return {"ok": False, "error": "GitHub rate limit reached for public lookups. Your submitted repos still prove skills; try the profile scan again later."}
    if r.status_code != 200:
        return {"ok": False, "error": f"GitHub returned {r.status_code}."}
    repos = [x for x in r.json() if not x.get("fork")]
    langs = {}
    for x in repos:
        if x.get("language"):
            langs[x["language"]] = langs.get(x["language"], 0) + 1
    return {"ok": True, "repo_count": len(repos), "languages": langs, "repos": [{"name": x["name"], "language": x.get("language"), "url": x["html_url"], "description": (x.get("description") or "")[:120]} for x in repos[:30]]}


GH_TTL_HOURS = 6


async def github_cached(username):
    key = username.lower()
    cached = await db.github_cache.find_one({"username": key}, {"_id": 0})
    fresh = cached and (datetime.now(timezone.utc) - datetime.fromisoformat(cached["at"])).total_seconds() < GH_TTL_HOURS * 3600
    if fresh:
        return cached["data"]
    data = await asyncio.to_thread(fetch_github_profile, username)
    if data.get("ok"):
        await db.github_cache.update_one({"username": key}, {"$set": {"username": key, "data": data, "at": now()}}, upsert=True)
        return data
    if cached:
        return {**cached["data"], "stale": True}
    return data


@api.put("/onboarding/details")
async def details(body: Details, p: dict = Depends(get_profile)):
    if not p.get("consent"):
        raise HTTPException(403, "Accept the privacy notice first.")
    skills = []
    for s in body.claimed_skills[:30]:
        n = normalize_skill(s)
        if n and n not in skills:
            skills.append(n)
    await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {
        "degree": body.degree, "university": body.university, "grad_year": body.grad_year, "claimed_skills": skills}})
    return {"ok": True}


def parse_github_username(raw):
    raw = (raw or "").strip().rstrip("/")
    m = re.search(r"github\.com/([A-Za-z0-9-]{1,39})", raw)
    u = (m.group(1) if m else raw.lstrip("@"))
    if u.lower() in {"orgs", "settings", "login", "features", "pricing", "about", "topics", "explore", "marketplace", "sponsors", "enterprise", "notifications", "pulls", "issues"}:
        return None
    return u if re.fullmatch(r"[A-Za-z0-9-]{1,39}", u or "") else None


@api.put("/onboarding/github")
async def github_step(body: GithubIn, p: dict = Depends(get_profile)):
    if not p.get("consent"):
        raise HTTPException(403, "Accept the privacy notice first.")
    if not body.github.strip():
        await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"github_username": None, "github_evidence": None}})
        return {"ok": True, "github": None}
    gh = parse_github_username(body.github)
    if not gh:
        raise HTTPException(400, "That doesn't look like a GitHub username or profile URL.")
    evidence = dict(await github_cached(gh))
    evidence["fetched_at"] = now()
    await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"github_username": gh, "github_evidence": evidence}})
    return {"ok": True, "username": gh, "github": evidence}


@api.get("/sparks")
async def sparks():
    return SPARKS


@api.put("/spark")
async def set_spark(body: SparkIn, p: dict = Depends(get_profile)):
    if not p.get("consent") or not p.get("degree") or not p.get("university"):
        raise HTTPException(403, "Finish the privacy notice and your details first.")
    spark = {"title": body.title.strip(), "description": body.description, "custom": body.custom} if body.title.strip() else None
    await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"spark": spark, "onboarded": True}})
    return {"ok": True}


# ---------- overview / gap ----------
async def user_subs(uid):
    return (await db.submissions.find({"user_id": uid}, {"_id": 0, "stage_log": 0, "structure": 0}).sort("created_at", DESCENDING).to_list(100))[::-1]


def active_contract(p, subs):
    verified = {s["contract_id"] for s in subs if s["status"] == "done" and s["score"]["verified"]}
    for c in CONTRACTS:
        if c["id"] not in verified:
            return c["id"]
    return CONTRACTS[-1]["id"]


def headline(subs, uid_extra=None):
    h = aggregate(subs)
    return h


@api.get("/overview")
async def overview(p: dict = Depends(get_profile)):
    subs = await user_subs(p["user_id"])
    done = [s for s in subs if s["status"] == "done"]
    act = active_contract(p, subs)
    contracts = []
    for c in CONTRACTS:
        mine = [s for s in done if s["contract_id"] == c["id"]]
        best = max(mine, key=lambda s: s["score"]["total"], default=None)
        state = "active" if c["id"] == act else ("verified" if best and best["score"]["verified"] else "attempted" if best else "locked")
        contracts.append({"id": c["id"], "title": c["title"], "stack": c["stack"], "summary": c["summary"], "checks": [{"id": k["id"], "text": k["text"], "pillar": k["pillar"]} for k in c["checks"]],
                          "state": state, "best_total": best["score"]["total"] if best else None, "best_submission": best["id"] if best else None})
    latest = done[-1] if done else None
    lessons_open = await db.lesson_progress.find({"user_id": p["user_id"], "state": {"$ne": "done"}}, {"_id": 0, "user_id": 0}).sort("updated_at", -1).to_list(3)
    running = next((s for s in reversed(subs) if s["status"] == "running"), None)
    return {
        "profile": p, "lessons_open": lessons_open, "active_contract": act, "contracts": contracts, "headline": aggregate(subs), "verified_headline": aggregate(subs, True),
        "benchmark": INTERNSHIP_BENCHMARK, "unverified_cap": UNVERIFIED_CAP,
        "next_unlock": next_unlock(latest), "latest_submission_id": latest["id"] if latest else None,
        "running_submission_id": running["id"] if running else None,
        "history": [{"id": s["id"], "contract_id": s["contract_id"], "contract_title": CONTRACT_BY_ID[s["contract_id"]]["title"], "repo": s["owner_repo"],
                     "status": s["status"], "total": s["score"]["total"] if s.get("score") else None,
                     "verified": s["score"]["verified"] if s.get("score") else False, "created_at": s["created_at"], "error": s.get("error")} for s in reversed(subs)][:12],
    }


@api.post("/gap/refresh")
async def gap_refresh(p: dict = Depends(get_profile)):
    if not p.get("github_username"):
        raise HTTPException(400, "Add your GitHub username first.")
    ev = dict(await github_cached(p["github_username"]))
    ev["fetched_at"] = now()
    await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"github_evidence": ev}})
    return await gap(await db.profiles.find_one({"user_id": p["user_id"]}, {"_id": 0}))


@api.get("/gap")
async def gap(p: dict = Depends(get_profile)):
    subs = [s for s in await user_subs(p["user_id"]) if s["status"] == "done"]
    proof = {}
    ge = p.get("github_evidence") or {}
    if ge.get("ok"):
        for lang, n in ge["languages"].items():
            name = {"HTML": "HTML/CSS", "CSS": "HTML/CSS"}.get(lang, lang)
            proof.setdefault(name, {"source": "github", "detail": f"{n} public repo(s) primarily in {lang}"})
    for s in subs:
        for sk, e in (s.get("skill_evidence") or {}).items():
            proof[sk] = {"source": "code", "detail": f"{e['file']}:{e['line']} in {s['owner_repo']}"}
    rows = []
    for sk in p.get("claimed_skills", []):
        if sk in proof:
            rows.append({"skill": sk, "status": "proven", **proof[sk]})
        elif sk in CHECKABLE:
            rows.append({"skill": sk, "status": "unproven", "source": None, "detail": "Claimed on resume, no code evidence yet."})
        else:
            rows.append({"skill": sk, "status": "not_checkable", "source": None, "detail": "Wingtern cannot verify this from code."})
    claimed = set(p.get("claimed_skills", []))
    extras = [{"skill": k, **v} for k, v in proof.items() if k not in claimed]
    return {"rows": rows, "extras": extras, "github": {k: ge.get(k) for k in ("ok", "error", "repo_count", "languages", "repos", "fetched_at")} if ge else None,
            "github_username": p.get("github_username"), "submissions_scanned": len(subs)}


@api.get("/contracts")
async def contracts():
    return [{k: v for k, v in c.items() if k != "weight"} for c in CONTRACTS]


# ---------- submissions ----------
async def set_stage(sid, stage):
    await db.submissions.update_one({"id": sid}, {"$set": {"stage": stage}, "$push": {"stage_log": {"stage": stage, "at": now()}}})


async def process_submission(sid):
    sub = await db.submissions.find_one({"id": sid}, {"_id": 0})
    p = await db.profiles.find_one({"user_id": sub["user_id"]}, {"_id": 0})
    contract = CONTRACT_BY_ID[sub["contract_id"]]
    try:
        async def work():
            await set_stage(sid, "fetching")
            fetched = await asyncio.to_thread(fetch_repo, sub["owner"], sub["repo"], sub.get("branch"))
            await set_stage(sid, "parsing")
            S = parse_structure(sub["owner"], sub["repo"], fetched)
            same = await db.submissions.find_one({"id": sub.get("rerun_of"), "user_id": sub["user_id"], "owner_repo": sub["owner_repo"], "contract_id": sub["contract_id"], "sha": S["sha"], "status": "done"}, {"_id": 0, "checks": 1, "findings": 1, "gate": 1}) if sub.get("rerun_of") else None
            if same:
                return S, same["checks"], same["findings"], same["gate"], True
            checks, findings, gate = await run_pipeline(fetched["files"], S, contract, p.get("spark"), lambda st: set_stage(sid, st))
            return S, checks, findings, gate, False
        S, checks, findings, gate, unchanged = await asyncio.wait_for(work(), 180)
        await set_stage(sid, "scoring")
        gate.update(verified=sum(f["verified"] for f in findings), unverified=sum(not f["verified"] for f in findings))
        prev = await db.submissions.find_one({"id": sub.get("rerun_of"), "user_id": sub["user_id"], "owner_repo": sub["owner_repo"], "contract_id": sub["contract_id"]}, {"_id": 0, "viva": 1, "hint_penalty": 1}) if sub.get("rerun_of") else None
        hint_pen = 0
        if prev and (prev.get("viva") or {}).get("passed"):
            viva = prev["viva"]
            hint_pen = prev.get("hint_penalty", 0)
        else:
            v = build_viva(findings, S)
            viva = {**v, **viva_state(v["questions"])}
        score = compute_score(checks, findings, viva, hint_pen)
        summary = {"routes": len(S["routes"]), "models": len(S["models"]), "functions": len(S["functions"]), "tests": len(S["tests"]),
                   "languages": S["languages"], "files": len(S["files"]), "total_files": S["total_files"], "sampled": S["sampled"],
                   "route_list": [f"{r['method']} {r['path']}" for r in S["routes"][:12]]}
        mismatch = None
        if p.get("github_username"):
            mismatch = sub["owner"].lower() == p["github_username"].lower()
        dup = await db.submissions.count_documents({"owner_repo": sub["owner_repo"], "user_id": {"$ne": sub["user_id"]}, "status": "done"}) > 0
        await db.submissions.update_one({"id": sid}, {"$set": {
            "status": "done", "stage": "done", "sha": S["sha"], "structure": summary, "checks": checks, "findings": findings, "gate": gate,
            "viva": viva, "score": score, "hint_penalty": hint_pen, "skill_evidence": evidence_from_structure(S), "owner_matches_profile": mismatch,
            "seen_from_other_account": dup, "unchanged": unchanged, "finished_at": now()}})
    except RepoError as e:
        await db.submissions.update_one({"id": sid}, {"$set": {"status": "failed", "error": str(e)}})
    except asyncio.TimeoutError:
        await db.submissions.update_one({"id": sid}, {"$set": {"status": "failed", "error": "The review took too long. Try a smaller repo."}})
    except Exception as e:
        logger.exception("pipeline failed")
        await db.submissions.update_one({"id": sid}, {"$set": {"status": "failed", "error": f"Review failed: {str(e)[:160]}"}})


@api.post("/submissions")
async def submit(body: SubmitIn, p: dict = Depends(get_profile)):
    if not p.get("onboarded"):
        raise HTTPException(400, "Finish onboarding first.")
    if body.contract_id not in CONTRACT_BY_ID:
        raise HTTPException(404, "Unknown contract.")
    try:
        owner, repo, branch = parse_repo_url(body.repo_url)
    except RepoError as e:
        raise HTTPException(400, str(e))
    if await db.submissions.find_one({"user_id": p["user_id"], "status": "running"}, {"_id": 0, "id": 1}):
        raise HTTPException(409, "A review is already running. Wait for it to finish.")
    subs = await user_subs(p["user_id"])
    sid = uuid.uuid4().hex[:12]
    doc = {"id": sid, "user_id": p["user_id"], "contract_id": body.contract_id, "repo_url": f"https://github.com/{owner}/{repo}", "owner": owner, "repo": repo,
           "branch": branch, "owner_repo": f"{owner}/{repo}".lower(), "status": "running", "stage": "queued", "stage_log": [], "created_at": now(),
           "baseline": aggregate(subs)["total"], "hint_penalty": 0, "findings": [], "checks": []}
    if body.rerun_of:
        prev = await db.submissions.find_one({"id": body.rerun_of, "user_id": p["user_id"], "status": "done"}, {"_id": 0, "id": 1, "owner_repo": 1, "contract_id": 1})
        if not prev:
            raise HTTPException(404, "The review you are re-running was not found.")
        if prev["owner_repo"] != doc["owner_repo"] or prev["contract_id"] != body.contract_id:
            raise HTTPException(400, "A re-run must use the same repo and milestone as the review it follows.")
        doc["rerun_of"] = prev["id"]
    await db.submissions.insert_one(dict(doc))
    t = asyncio.create_task(process_submission(sid))
    _tasks.add(t)
    t.add_done_callback(_tasks.discard)
    return {"id": sid}


async def load_sub(sid, uid):
    s = await db.submissions.find_one({"id": sid, "user_id": uid}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Submission not found.")
    return s


async def decorate(s, uid):
    subs = await user_subs(uid)
    h = aggregate(subs)
    out = public_sub(s)
    out["headline"] = {**h, "delta": round(h["total"] - s.get("baseline", 0), 1), "benchmark": INTERNSHIP_BENCHMARK}
    out["contract"] = {"id": s["contract_id"], "title": CONTRACT_BY_ID[s["contract_id"]]["title"]}
    out["next_unlock"] = next_unlock(s)
    if s.get("rerun_of") and s.get("status") == "done":
        prev = await db.submissions.find_one({"id": s["rerun_of"], "user_id": uid, "status": "done"}, {"_id": 0})
        if prev:
            out["rerun"] = {**compare_runs(prev, s), "unchanged": bool(s.get("unchanged"))}
    return out


PLAIN_SYSTEM = ("You rewrite code-review findings for a student who finds code intimidating. For each finding give: problem (ONE plain sentence, max 22 words), "
                "why_it_matters (1-2 sentences about real users or their project), fix_steps (2-4 short plain steps, no code blocks, define technical words in brackets). "
                'Output JSON: {"items":[{"id":str,"problem":str,"why_it_matters":str,"fix_steps":[str]}]}')


async def ensure_plain(s):
    todo = [f for f in s.get("findings", []) if not f.get("problem")]
    if not todo:
        return s
    brief = [{"id": f["id"], "title": f["title"], "file": f["file"], "explanation": f["explanation"], "fix": f["fix"][:500]} for f in todo]
    try:
        out = await llm_json(PLAIN_SYSTEM, json.dumps(brief))
    except Exception:
        return s
    by = {i.get("id"): i for i in out.get("items", []) if isinstance(i, dict)}
    for f in todo:
        i = by.get(f["id"])
        if i and i.get("problem"):
            f["problem"], f["why_it_matters"] = str(i["problem"])[:300], str(i.get("why_it_matters") or "")[:500]
            f["fix_steps"] = [str(x)[:300] for x in (i.get("fix_steps") or [])][:5]
    await db.submissions.update_one({"id": s["id"]}, {"$set": {"findings": s["findings"]}})
    return s


@api.get("/submissions/{sid}")
async def get_submission(sid: str, plain: bool = False, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    return await decorate(await ensure_plain(s) if plain else s, p["user_id"])


async def purge_user_data(uid):
    owned = [e["id"] async for e in db.events.find({"owner_id": uid}, {"_id": 0, "id": 1})]
    await db.event_attendees.delete_many({"$or": [{"user_id": uid}, {"event_id": {"$in": owned}}]})
    await db.events.delete_many({"owner_id": uid})
    for coll in ("event_seen", "lesson_progress", "submissions", "profiles"):
        await db[coll].delete_many({"user_id": uid})


@api.delete("/account")
async def delete_account(user: dict = Depends(require_user)):
    uid = user["user_id"]
    if uid in (DEMO_UID, "demo-organizer"):
        raise HTTPException(403, "The sample account cannot be deleted.")
    if not await run_in_threadpool(delete_clerk_user, uid):
        raise HTTPException(502, "Could not remove your sign-in right now. Nothing was deleted. Please try again.")
    await db.deleted_users.update_one({"user_id": uid}, {"$setOnInsert": {"at": now()}}, upsert=True)
    await purge_user_data(uid)
    return {"deleted": True}


@api.get("/health")
async def health():
    await db.command("ping")
    return {"ok": True}


@api.post("/submissions/{sid}/findings/{fid}/fixed")
async def mark_fixed(sid: str, fid: str, body: FixedIn, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    f = next((x for x in s["findings"] if x["id"] == fid), None)
    if not f:
        raise HTTPException(404, "Finding not found.")
    f["fixed"] = body.fixed
    await db.submissions.update_one({"id": sid, "findings.id": fid}, {"$set": {"findings.$.fixed": body.fixed}})
    return {"fixed": body.fixed, "ticked": sum(1 for x in s["findings"] if x.get("fixed")), "total": len(s["findings"])}


@api.post("/submissions/{sid}/hint")
async def hint(sid: str, body: HintIn, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    f = next((x for x in s["findings"] if x["id"] == body.finding_id), None)
    if not f:
        raise HTTPException(404, "Finding not found.")
    skipped = False
    if body.level not in f.get("hints_seen", []):
        f["hints_seen"] = sorted(set(f.get("hints_seen", []) + [body.level]))
        await db.submissions.update_one({"id": sid}, {"$set": {"findings": s["findings"]}})
    return {"skipped_ladder": skipped, "penalty": 0, **await decorate(await load_sub(sid, p["user_id"]), p["user_id"])}


async def ensure_viva(s):
    v = s.get("viva") or {}
    if v.get("map") is not None or any(q.get("grade") for q in v.get("questions", [])):
        return s
    try:
        fetched = await asyncio.to_thread(fetch_repo, s["owner"], s["repo"], s.get("branch"))
        S = parse_structure(s["owner"], s["repo"], fetched)
    except RepoError:
        raise HTTPException(409, "Could not reload this repo to build the viva map. Re-submit the repo.")
    nv = build_viva(s["findings"], S)
    s["viva"] = {**nv, **viva_state(nv["questions"])}
    await db.submissions.update_one({"id": s["id"]}, {"$set": {"viva": s["viva"]}})
    return s


@api.get("/submissions/{sid}/viva")
async def get_viva(sid: str, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    if s["status"] == "done":
        await ensure_viva(s)
    return await decorate(await load_sub(sid, p["user_id"]), p["user_id"])


@api.post("/submissions/{sid}/viva/reset")
async def viva_reset(sid: str, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    v = s.get("viva") or {}
    if s["status"] != "done" or v.get("map") is None or not v.get("complete") or v.get("passed"):
        raise HTTPException(409, "You can retake the viva only after finishing it below the pass mark.")
    if v.get("resets", 0) >= 2:
        raise HTTPException(409, "You have used both retakes for this repo.")
    s["viva"] = {**reset_viva(v), **viva_state(v["questions"])}
    score = compute_score(s["checks"], s["findings"], s["viva"], s.get("hint_penalty", 0))
    await db.submissions.update_one({"id": sid}, {"$set": {"viva": s["viva"], "score": score}})
    return await decorate(await load_sub(sid, p["user_id"]), p["user_id"])


@api.post("/submissions/{sid}/viva/act")
async def viva_act(sid: str, body: VivaIn, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    if s["status"] != "done":
        raise HTTPException(409, "Review is not finished.")
    await ensure_viva(s)
    qs, blocks = s["viva"]["questions"], s["viva"].get("map")
    if blocks is None:
        raise HTTPException(409, "This viva was completed in the earlier format.")
    q = next((x for x in qs if x["id"] == body.question_id), None)
    if not q:
        raise HTTPException(404, "Question not found.")
    if q["status"] != "open" and not (q["kind"] == "why" and q["attempts"] < 2 and body.action == "answer"):
        raise HTTPException(409, "This question is already settled.")
    if body.action == "hint":
        if q["hinted"]:
            raise HTTPException(409, "Hint already used.")
        q["hinted"] = True
        if q["kind"] == "block":
            q["eliminated"] = eliminated(q, blocks)
    elif body.action == "skip":
        skip_question(q, blocks)
    elif q["kind"] == "block":
        if body.block_id not in {b["id"] for b in blocks}:
            raise HTTPException(400, "Pick one of the blocks on the map.")
        if body.block_id in q.get("wrong", []):
            raise HTTPException(409, "You already tried that block.")
        apply_block_pick(q, body.block_id, blocks)
    else:
        text = (body.answer or "").strip()
        if len(text.split()) < 4:
            raise HTTPException(400, "Write a short reason, or tap a suggestion to start.")
        f = next((x for x in s["findings"] if x["id"] == q.get("finding_id")), None)
        res = await grade_why(q, f, text)
        if not res:
            raise HTTPException(503, "Grader is unavailable. Your answer was not counted; try again.")
        raw, verdict, fb, miss = res
        q["attempts"] += 1
        if q.get("grade") and q.get("raw", 0) >= raw:
            fb = "Your earlier answer scored higher, so it stands. " + q["grade"]["feedback"]
        else:
            q["raw"], q["answer"] = raw, text
            finalize(q, raw, verdict, fb, miss)
    s["viva"] = {**s["viva"], **viva_state(qs)}
    score = compute_score(s["checks"], s["findings"], s["viva"], s.get("hint_penalty", 0))
    await db.submissions.update_one({"id": sid}, {"$set": {"viva": s["viva"], "score": score}})
    return await decorate(await load_sub(sid, p["user_id"]), p["user_id"])


LI_SYSTEM = ("Write a LinkedIn post (110 to 160 words) in first person for an Indian CS student sharing a verified engineering milestone. "
             "Tone: honest, specific, no hype, no hashtags spam (max 3), no emojis. Mention one concrete thing the code review caught and what they learned. "
             "Mention the score only as 'X/100 on Wingtern, verified through a code viva'. Return plain text only.")


@api.post("/submissions/{sid}/linkedin")
async def linkedin(sid: str, p: dict = Depends(get_profile)):
    s = await load_sub(sid, p["user_id"])
    if not s.get("score", {}).get("verified"):
        raise HTTPException(409, "Pass the viva first. Only verified work gets a LinkedIn draft.")
    if s.get("linkedin"):
        return {"draft": s["linkedin"]}
    top = next((f for f in s["findings"] if f["verified"]), None)
    spark = (p.get("spark") or {}).get("title", "")
    prompt = (f"Student: {p['name']}, {p.get('degree')}, {p.get('university')}. Building: {spark}. Milestone: {CONTRACT_BY_ID[s['contract_id']]['title']}. "
              f"Repo: {s['repo_url']}. Score: {round(s['score']['total'])}/100. Strongest review finding: {top['title'] + ' - ' + top['explanation'] if top else 'none'}.")
    try:
        draft = (await llm_text(LI_SYSTEM, prompt)).strip()
    except Exception:
        raise HTTPException(503, "Could not draft the post right now. Try again.")
    await db.submissions.update_one({"id": sid}, {"$set": {"linkedin": draft}})
    return {"draft": draft}


# ---------- verified profile ----------
@api.post("/profile/publish")
async def publish(body: PublishIn, p: dict = Depends(get_profile)):
    if body.public and not await db.submissions.find_one({"user_id": p["user_id"], "status": "done", "score.verified": True}, {"_id": 0, "id": 1}):
        raise HTTPException(409, "Pass at least one viva before publishing.")
    await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"public": body.public}})
    return {"public": body.public, "handle": p["handle"]}


@api.get("/public/{handle}")
async def public_profile(handle: str):
    p = await db.profiles.find_one({"handle": handle, "public": True}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Profile not found or not published.")
    subs = [s for s in await user_subs(p["user_id"]) if s["status"] == "done" and s["score"]["verified"]]
    best = {}
    for s in subs:
        if s["contract_id"] not in best or s["score"]["total"] > best[s["contract_id"]]["score"]["total"]:
            best[s["contract_id"]] = s
    h = aggregate(subs, True)
    return {
        "sample": p.get("role") == "demo", "name": p["name"], "university": p.get("university"), "degree": p.get("degree"), "spark": (p.get("spark") or {}).get("title"),
        "score": h["total"], "pillars": h["pillars"], "benchmark": INTERNSHIP_BENCHMARK,
        "milestones": [{"contract": CONTRACT_BY_ID[c]["title"], "total": s["score"]["total"], "repo": s["owner_repo"], "repo_url": s["repo_url"],
                        "commit": s.get("sha"), "commit_url": f"{s['repo_url']}/commit/{s['sha']}" if s.get("sha") else None,
                        "verified_at": s.get("finished_at"), "verified_findings": sum(f["verified"] for f in s["findings"])} for c, s in best.items()],
        "history": [{"at": s.get("finished_at"), "total": s["score"]["total"], "contract": CONTRACT_BY_ID[s["contract_id"]]["title"]} for s in subs],
        "learning": await learn_mod.learning_stats(db, p["user_id"]),
        "note": "Scores use seeded sample weights and an unvalidated benchmark. Verified means the student passed a code viva on this repo.",
    }


@api.get("/public/{handle}/card.png")
async def share_card(handle: str):
    data = await public_profile(handle)
    png = await asyncio.to_thread(render_card, data, handle)
    return Response(png, media_type="image/png", headers={"Cache-Control": "public, max-age=300"})


@api.get("/share/{handle}", response_class=HTMLResponse)
async def share_page(handle: str, request: Request):
    data = await public_profile(handle)
    host = request.headers.get("x-forwarded-host") or request.headers["host"]
    proto = request.headers.get("x-forwarded-proto", "https").split(",")[0]
    return HTMLResponse(share_html(data, handle, f"{proto}://{host}"))


DEMO_UID = "demo-student"
DEMO_SKILLS = ["Python", "FastAPI", "React", "SQL", "Docker", "Java", "Kubernetes"]


def demo_submission(uid, sid):
    d = json.loads((ROOT_DIR / "demo_seed.json").read_text())
    now_ = now()
    return {**d, "id": sid, "user_id": uid, "demo": True, "baseline": 0, "created_at": now_, "finished_at": now_, "hint_penalty": 0}


async def seed_demo():
    await db.profiles.update_one({"user_id": DEMO_UID}, {"$set": {
        "user_id": DEMO_UID, "name": "Aarav Sharma (sample student)", "email": None, "handle": "demo-student", "role": "demo", "degree": "B.Tech CSE",
        "university": "Sample Institute of Technology", "grad_year": 2027, "claimed_skills": DEMO_SKILLS, "github_username": None, "github_evidence": None,
        "consent": {"age_confirmed": True, "privacy_accepted": True, "at": now(), "notice_version": "2026-12-v1"},
        "spark": {"title": "Full-stack template study", "description": "Sample data for the demo.", "custom": True}, "onboarded": True, "public": True}}, upsert=True)
    await db.submissions.replace_one({"id": "demo-seed-sub"}, demo_submission(DEMO_UID, "demo-seed-sub"), upsert=True)
    plain = {f["id"]: {k: f[k] for k in ("title", "problem", "why_it_matters", "fix_steps")} for f in json.loads((ROOT_DIR / "demo_seed.json").read_text())["findings"]}
    async for d in db.submissions.find({"demo": True, "id": {"$ne": "demo-seed-sub"}}, {"_id": 0, "id": 1, "findings": 1}):
        for f in d["findings"]:
            f.update(plain.get(f["id"], {}))
        await db.submissions.update_one({"id": d["id"]}, {"$set": {"findings": d["findings"]}})


async def seed_demo_event():
    await db.events.update_one({"id": "sample-meetup"}, {"$set": {
        "id": "sample-meetup", "owner_id": "demo-organizer", "organizer": "Sample Campus Club", "sample": True, "status": "published", "source": "form",
        "title": "Backend Basics Night (sample event)", "description": "A relaxed evening on building and defending a small FastAPI service. Sample event so you can see how verified attendees appear.",
        "starts_at": "2026-12-20 17:00 IST", "location": "Online", "url": "", "skills": ["Python", "FastAPI", "Docker"], "created_at": now()}}, upsert=True)
    await db.event_attendees.update_one({"event_id": "sample-meetup", "user_id": DEMO_UID}, {"$setOnInsert": {"at": now()}}, upsert=True)
    for n, (key, title) in enumerate([("demo-l1", "Authentication vs authorization"), ("demo-l2", "Input validation"), ("demo-l3", "Why a database layer"), ("demo-l4", "Error handling")]):
        t = (datetime.now(timezone.utc) - timedelta(days=min(n, 2))).isoformat()
        await db.lesson_progress.update_one({"user_id": DEMO_UID, "key": key}, {"$set": {"state": "done", "done_at": t, "updated_at": t, "concept": title, "title": title, "interest": "Cricket", "depth": "quick"}}, upsert=True)


@api.post("/demo/load")
async def demo_load(p: dict = Depends(get_profile)):
    existing = await db.submissions.find_one({"user_id": p["user_id"], "demo": True}, {"_id": 0, "id": 1})
    if existing:
        return {"id": existing["id"]}
    if not p.get("onboarded"):
        await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {
            "consent": {"age_confirmed": True, "privacy_accepted": True, "at": now(), "notice_version": "2026-12-v1"},
            "degree": "B.Tech CSE", "university": "Sample Institute of Technology", "grad_year": 2027, "claimed_skills": DEMO_SKILLS,
            "spark": {"title": "Full-stack template study", "description": "Sample data for the demo.", "custom": True}, "onboarded": True}})
    sid = uuid.uuid4().hex[:12]
    await db.submissions.insert_one(demo_submission(p["user_id"], sid))
    return {"id": sid}


def optional_uid(request: Request):
    try:
        return require_user(request)["user_id"]
    except HTTPException:
        return None


app.include_router(api)
app.include_router(learn_mod.make_router(db, get_profile, now))
app.include_router(events_mod.make_router(db, get_profile, optional_uid, now))
app.include_router(opps_mod.make_router(db, optional_uid))
app.include_router(clerk_router)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','), allow_methods=["*"], allow_headers=["*"])
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def startup():
    await seed_demo()
    await seed_demo_event()
    async for d in db.submissions.find({"status": "done", "score.core": {"$exists": False}}, {"_id": 0, "id": 1, "checks": 1, "findings": 1, "viva": 1, "hint_penalty": 1}):
        await db.submissions.update_one({"id": d["id"]}, {"$set": {"score": compute_score(d["checks"], d["findings"], d.get("viva"), d.get("hint_penalty", 0))}})
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await db.submissions.update_many({"status": "running", "created_at": {"$lt": (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()}}, {"$set": {"status": "failed", "error": "Server restarted during review. Please resubmit."}})


@app.on_event("shutdown")
async def shutdown():
    app.state.index_task.cancel()
    client.close()
