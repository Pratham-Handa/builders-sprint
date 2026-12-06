"""Review pipeline: three reviewers, grounding/confidence gate, scoring, viva and gap scan."""
import asyncio
import re

from analyzer import numbered, run_detector, select_code, snippet_for
from contracts import (BONUS_MAX, CORE_MAX, PILLAR_SCALE, CONTRACT_BY_ID, CONTRACTS, INTERNSHIP_BENCHMARK, PILLAR_LABELS, PILLAR_MAX,
                       UNVERIFIED_CAP, VERIFY_CONFIDENCE, VIVA_PASS)
from llm import llm_json

REVIEWERS = {
    "structure": "CODE STRUCTURE: is the project easy to read and change? Look for logic mixed into route handlers, duplicated code, dead code, huge functions, unclear naming, missing separation between routes, data models and database code.",
    "hygiene": "API and DB HYGIENE: is user data handled safely? Look for unchecked input, routes that change data without a login check, SQL or NoSQL built from raw strings, plain-text or weakly hashed passwords, lists with no page limit, errors that leak internals, wrong status codes, queries inside loops.",
    "production": "PRODUCTION READINESS: will it survive real users? Look for secrets or hosts typed into code, CORS allowing everything, swallowed exceptions, no logging, health checks that check nothing, no timeouts on outside calls, no tests, no Docker or CI, README missing run steps.",
}
SEV_PTS = {"critical": 5, "major": 3, "minor": 1}
PILLAR_DEDUCT_CAP = 10

SYSTEM = (
    "You are a senior engineer mentoring a junior Indian CS student. Voice: candid, grounded, zero hype, never condescending. "
    "You review ONLY the numbered code supplied. Every finding must cite a real file and line range that appears in the supplied code. "
    "Never invent files, functions or lines. If you are unsure a problem is real, say so through a LOW confidence value. "
    "Give 2 to 4 findings, ordered by importance. Include genuine strengths only if they matter to the finding. "
    "The reader is a student who finds code intimidating: lead with the PROBLEM in plain words, explain what could go wrong for real users, then give fix steps in plain words. Define any technical word in brackets the first time. "
    "Output JSON: {\"findings\":[{\"file\":str,\"line_start\":int,\"line_end\":int,\"quote\":\"short exact text copied from the cited line\","
    "\"severity\":\"critical|major|minor\",\"title\":str (max 9 words, plain words),\"problem\":str (ONE plain sentence, max 22 words, what is wrong),\"why_it_matters\":str (1-2 sentences, what goes wrong for real users or the student's project),\"fix_steps\":[2 to 4 short plain-language steps, no code blocks],\"explanation\":str (2 to 3 sentences, what is wrong and why it bites in production),"
    "\"nudge\":str (one question or pointer that does NOT give the answer),\"fix\":str (concrete fix, may include a short code snippet),"
    "\"confidence\":float 0..1,\"questions\":[2 interview-style questions a reviewer would ask about exactly this code]}]}"
)


async def run_reviewer(kind, contract, spark, S, chosen, det_summary):
    code = "\n\n".join(f"=== FILE: {p} ===\n{t}" for p, t in chosen)
    struct = {
        "repo": S["repo"], "routes": [f"{r['method']} {r['path']} ({r['file']}:{r['line']})" for r in S["routes"][:25]],
        "models": [f"{m['name']} ({m['file']}:{m['line']})" for m in S["models"][:15]],
        "tests": S["tests"][:8], "config": S["config"], "deterministic_checks": det_summary,
    }
    spark_txt = f"The student says they are building: {spark.get('title')}. {spark.get('description', '')}" if spark else "No personal project goal given."
    prompt = (
        f"Your focus: {REVIEWERS[kind]}\nMilestone contract: {contract['title']}. {contract['summary']}\n{spark_txt}\n"
        "Frame at least one explanation in terms of that project when natural.\n"
        f"Structural parse (ground truth from a parser, do not contradict):\n{struct}\n\nCODE:\n{code}"
    )
    try:
        out = await llm_json(SYSTEM, prompt)
    except Exception:
        return kind, None
    return kind, out.get("findings", []) if isinstance(out, dict) else []


def _norm(s):
    return re.sub(r"\s+", "", s or "")


def ground_findings(kind, raw, files, S):
    """Drop findings that cite nothing real; downgrade confidence on weak grounding."""
    kept, dropped = [], 0
    paths = list(files.keys())
    for f in raw or []:
        try:
            path = str(f.get("file", "")).lstrip("./")
            if path not in files:
                m = [p for p in paths if p.endswith(path) or path.endswith(p)]
                path = m[0] if len(m) == 1 else None
            if not path:
                dropped += 1
                continue
            lines = files[path].splitlines()
            a, b = int(f.get("line_start", 0)), int(f.get("line_end", f.get("line_start", 0)))
            if a < 1 or a > len(lines):
                dropped += 1
                continue
            b = min(max(b, a), len(lines), a + 24)
            conf = max(0.0, min(1.0, float(f.get("confidence", 0.5))))
            quote = _norm(f.get("quote"))
            window = _norm("\n".join(lines[max(0, a - 3):min(len(lines), b + 2)]))
            note = None
            if quote:
                if quote not in window:
                    conf -= 0.3
                    note = "quote not found at cited lines"
            else:
                conf -= 0.1
            conf = round(max(0.05, conf), 2)
            if conf < 0.4:
                dropped += 1
                continue
            sev = f.get("severity") if f.get("severity") in SEV_PTS else "minor"
            kept.append({
                "reviewer": kind, "file": path, "line_start": a, "line_end": b, "severity": sev,
                "title": str(f.get("title", "Finding"))[:90], "explanation": str(f.get("explanation", "")),
                "problem": str(f.get("problem") or "")[:300], "why_it_matters": str(f.get("why_it_matters") or "")[:500],
                "fix_steps": [str(x)[:300] for x in (f.get("fix_steps") or []) if str(x).strip()][:5],
                "nudge": str(f.get("nudge", "")), "fix": str(f.get("fix", "")), "confidence": conf,
                "verified": conf >= VERIFY_CONFIDENCE, "grounding_note": note,
                "snippet": snippet_for(files[path], a, b),
                "questions": [str(q) for q in (f.get("questions") or [])][:2],
                "hints_seen": [],
            })
        except Exception:
            dropped += 1
    return kept, dropped


def _words(t):
    return set(re.findall(r"[a-z]{4,}", (t or "").lower()))


def _same_problem(a, b):
    if a["file"] != b["file"] or abs(a["line_start"] - b["line_start"]) > 4:
        return False
    if a["reviewer"] == b["reviewer"]:
        return True
    wa, wb = _words(a["title"]), _words(b["title"])
    return bool(wa and wb) and len(wa & wb) / len(wa | wb) >= 0.3


def dedupe(findings):
    out = []
    for f in sorted(findings, key=lambda x: -x["confidence"]):
        if not any(_same_problem(f, g) for g in out):
            out.append(f)
    for i, f in enumerate(out, 1):
        f["id"] = f"f{i}"
    return out


def evaluate_checks(contract, S):
    res = []
    for c in contract["checks"]:
        sc, ev, note = run_detector(c["detector"], S)
        status = "pass" if sc >= 0.99 else "partial" if sc > 0 else "fail"
        res.append({**{k: c[k] for k in ("id", "text", "pillar", "weight", "detector")}, "score": round(sc, 2), "status": status, "evidence": ev[:3], "note": note})
    return res


def compute_score(checks, findings, viva, hint_penalty):
    pillars = {}
    for p in ("structure", "hygiene", "production"):
        cs = [c for c in checks if c["pillar"] == p]
        wsum = sum(c["weight"] for c in cs) or 1
        ratio = sum(c["score"] * c["weight"] for c in cs) / wsum
        ded = min(PILLAR_DEDUCT_CAP, sum(SEV_PTS[f["severity"]] for f in findings if f["reviewer"] == p and f["verified"]))
        pillars[p] = round(max(0.0, PILLAR_MAX * ratio - ded), 1)
    code_total = sum(pillars.values())
    passed = bool(viva and viva.get("passed"))
    viva_pts = round(PILLAR_MAX * viva["avg"], 1) if viva and viva.get("complete") else 0.0
    pillars["viva"] = viva_pts
    penalty = min(8, hint_penalty)
    core = (pillars["structure"] + viva_pts) * PILLAR_SCALE["structure"]
    bonus = (pillars["hygiene"] + pillars["production"]) * PILLAR_SCALE["hygiene"]
    uncapped = core + bonus - penalty
    capped = not passed and uncapped > UNVERIFIED_CAP
    total = min(uncapped, UNVERIFIED_CAP) if not passed else uncapped
    return {
        "pillars": pillars, "code_total": round(code_total, 1), "core": round(core, 1), "bonus": round(bonus, 1), "core_max": CORE_MAX, "bonus_max": BONUS_MAX,
        "uncapped": round(uncapped, 1), "total": round(max(0.0, total), 1),
        "capped": capped, "verified": passed, "hint_penalty": penalty, "benchmark": INTERNSHIP_BENCHMARK,
    }


def viva_state(questions):
    graded = [q for q in questions if q.get("grade")]
    complete = len(graded) == len(questions) and bool(questions)
    avg = sum(q["grade"]["score"] for q in graded) / len(questions) if questions else 0
    return {"complete": complete, "avg": round(avg, 3), "passed": complete and avg >= VIVA_PASS}


def aggregate(subs, verified_only=False):
    """Headline score: weighted average of best submission per attempted contract."""
    best = {}
    for s in subs:
        if s.get("status") != "done" or not s.get("score"):
            continue
        if verified_only and not s["score"]["verified"]:
            continue
        cid = s["contract_id"]
        if cid not in best or s["score"]["total"] > best[cid]["score"]["total"]:
            best[cid] = s
    if not best:
        return {"total": 0.0, "pillars": {p: 0.0 for p in PILLAR_LABELS}, "contracts_counted": 0}
    ws = {cid: (CONTRACT_BY_ID[cid]["weight"] or 0.1) for cid in best}
    tw = sum(ws.values())
    pillars = {p: round(sum(ws[c] * best[c]["score"]["pillars"][p] for c in best) / tw, 1) for p in PILLAR_LABELS}
    total = round(sum(ws[c] * best[c]["score"]["total"] for c in best) / tw, 1)
    return {"total": total, "pillars": pillars, "contracts_counted": len(best)}


def next_unlock(sub):
    if not sub or sub.get("status") != "done":
        return None
    sc, cands = sub["score"], []
    if not sc["verified"]:
        potential = (sc["pillars"]["structure"] + PILLAR_MAX * 0.8) * PILLAR_SCALE["structure"] + sc.get("bonus", 0)
        gain = round(max(potential - sc["total"], 0), 1)
        cands.append({"points": gain, "title": "Pass the viva", "detail": "Answer 5 short approach questions about your project map. This unlocks the verified score and lifts the 60-point cap.", "action": "viva"})
    for c in sub["checks"]:
        if c["status"] != "pass":
            pts = round(PILLAR_MAX * (1 - c["score"]) * c["weight"] / (sum(x["weight"] for x in sub["checks"] if x["pillar"] == c["pillar"]) or 1) * PILLAR_SCALE[c["pillar"]], 1)
            cands.append({"points": pts, "title": f"Fix: {c['text']}", "detail": c["note"], "action": "check", "ref": c["id"]})
    for f in sub["findings"]:
        if f["verified"] and not f.get("fixed"):
            cands.append({"points": round(SEV_PTS[f["severity"]] * PILLAR_SCALE[f["reviewer"]], 1), "title": f["title"], "detail": f"{f['file']}:{f['line_start']}", "action": "finding", "ref": f["id"]})
    return max(cands, key=lambda c: c["points"]) if cands else None


def _title_overlap(a, b):
    wa, wb = _words(a), _words(b)
    return len(wa & wb) / len(wa | wb) if wa and wb else 0.0


def same_finding(a, b):
    if a["file"] != b["file"]:
        return False
    return abs(a["line_start"] - b["line_start"]) <= 4 or _title_overlap(a["title"], b["title"]) >= 0.3


def compare_runs(prev, new):
    """What happened to the previous review's problems after a re-run."""
    resolved, still = [], []
    for f in prev["findings"]:
        item = {"title": f["title"], "reviewer": f["reviewer"], "ticked": bool(f.get("fixed"))}
        (still if any(same_finding(f, g) for g in new["findings"]) else resolved).append(item)
    fresh = [{"title": g["title"], "reviewer": g["reviewer"]} for g in new["findings"] if not any(same_finding(f, g) for f in prev["findings"])]
    return {"prev_total": prev["score"]["total"], "total": new["score"]["total"], "delta": round(new["score"]["total"] - prev["score"]["total"], 1),
            "resolved": resolved, "still_open": still, "new_issues": fresh,
            "prev_pillars": prev["score"]["pillars"]}


async def run_pipeline(files, S, contract, spark, set_stage):
    await set_stage("reviewing")
    checks = evaluate_checks(contract, S)
    det = [f"{c['text']}: {c['status']} ({c['note']})" for c in checks]
    chosen = select_code(files, S)
    results = await asyncio.gather(*[run_reviewer(k, contract, spark, S, chosen, det) for k in REVIEWERS])
    if all(r[1] is None for r in results):
        raise RuntimeError("All reviewers failed to respond. Please try again.")
    await set_stage("gating")
    all_f, dropped, failed = [], 0, []
    for kind, raw in results:
        if raw is None:
            failed.append(kind)
            continue
        kept, d = ground_findings(kind, raw, files, S)
        all_f += kept
        dropped += d
    return checks, dedupe(all_f), {"dropped_ungrounded": dropped, "failed_reviewers": failed}


GAP_SKILL_ALIASES = {
    "python": "Python", "fastapi": "FastAPI", "flask": "Flask", "django": "Django", "node": "Node.js", "nodejs": "Node.js", "node.js": "Node.js",
    "express": "Express", "expressjs": "Express", "express.js": "Express", "react": "React", "reactjs": "React", "react.js": "React",
    "java": "Java", "spring": "Spring Boot", "spring boot": "Spring Boot", "springboot": "Spring Boot", "mongodb": "MongoDB", "mongo": "MongoDB",
    "mysql": "MySQL", "postgres": "PostgreSQL", "postgresql": "PostgreSQL", "sql": "SQL", "docker": "Docker", "jwt": "JWT / Auth",
    "authentication": "JWT / Auth", "auth": "JWT / Auth", "rest": "REST APIs", "rest api": "REST APIs", "rest apis": "REST APIs", "restful apis": "REST APIs",
    "restful api": "REST APIs", "javascript": "JavaScript", "js": "JavaScript", "typescript": "TypeScript", "ts": "TypeScript",
    "testing": "Testing", "unit testing": "Testing", "pytest": "Testing", "jest": "Testing", "ci/cd": "CI/CD", "github actions": "CI/CD", "html": "HTML/CSS",
    "css": "HTML/CSS", "html/css": "HTML/CSS", "html5": "HTML/CSS", "css3": "HTML/CSS",
}
CHECKABLE = {"Python", "FastAPI", "Flask", "Django", "Node.js", "Express", "React", "Java", "Spring Boot", "MongoDB", "MySQL", "PostgreSQL", "SQL", "Docker",
             "JWT / Auth", "REST APIs", "JavaScript", "TypeScript", "Testing", "CI/CD", "HTML/CSS", "C++", "C", "Go", "Kotlin", "Dart", "PHP", "Ruby"}


def normalize_skill(s):
    s = s.strip()
    return GAP_SKILL_ALIASES.get(s.lower(), s)


def evidence_from_structure(S):
    ev = {}
    lang = {"python": "Python", "java": "Java"}
    if S["languages"].get("python"):
        ev["Python"] = {"file": next(f["path"] for f in S["files"] if f["lang"] == "python"), "line": 1}
    if S["languages"].get("java"):
        ev["Java"] = {"file": next(f["path"] for f in S["files"] if f["lang"] == "java"), "line": 1}
    jsf = [f["path"] for f in S["files"] if f["lang"] == "js"]
    if jsf:
        ts = [p for p in jsf if p.endswith((".ts", ".tsx"))]
        ev["JavaScript"] = {"file": jsf[0], "line": 1}
        if ts:
            ev["TypeScript"] = {"file": ts[0], "line": 1}
    ev.update(S.get("skill_evidence", {}))
    if S["routes"]:
        ev["REST APIs"] = {"file": S["routes"][0]["file"], "line": S["routes"][0]["line"]}
    if S["signals"].get("auth"):
        ev["JWT / Auth"] = S["signals"]["auth"]
    if S["config"]["dockerfile"]:
        ev["Docker"] = {"file": "Dockerfile", "line": 1}
    if S["tests"]:
        ev["Testing"] = {"file": S["tests"][0], "line": 1}
    if S["config"]["ci"]:
        ev["CI/CD"] = {"file": ".github/workflows", "line": 1}
    if "Express" in ev:
        ev.setdefault("Node.js", ev["Express"])
    return ev
