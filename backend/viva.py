"""Approach-based viva: a block map of the repo, 5 questions, hints and skips with point costs."""
from collections import Counter

from llm import llm_json

Q_MAX = 5
HINT_COST = 0.3
RETRY_SCORE = 0.6

ROLES = {
    "entry": "Receives every request and decides which function handles it.",
    "validation": "Checks incoming data is the right shape before anything uses it.",
    "auth": "Proves who the user is and what they may do.",
    "logic": "The rules and calculations that make the app do its job.",
    "models": "Defines what a record looks like: names, fields and types.",
    "db": "Reads and writes data that must survive a restart.",
    "config": "Settings and secrets kept outside the code, such as environment variables.",
    "errors": "Catches failures and turns them into clear responses.",
    "tests": "Automatic checks that prove a change did not break anything.",
    "deploy": "Files that package and run the app on a server (Docker, CI, Procfile).",
    "docs": "The README and notes that explain how to run and use the project.",
    "source": "The remaining source files that make up the project.",
}
LABELS = {
    "entry": "Routes & Entry", "validation": "Input Checks", "auth": "Auth & Security", "logic": "Business Logic", "models": "Data Models",
    "db": "Database Layer", "config": "Config & Secrets", "errors": "Error Handling", "tests": "Tests", "deploy": "Deploy & CI",
    "docs": "README & Docs", "source": "Other Source",
}
FLOW = ["entry", "validation", "auth", "logic", "models", "db", "config", "errors", "tests", "deploy", "docs", "source"]

BLOCK_QS = [
    ("entry", "A request arrives from the browser. Which block receives it first?"),
    ("db", "Where does your app permanently store its data?"),
    ("models!", "Where is the shape of your data (its fields) defined?"),
    ("validation", "Someone sends a bad value, like an empty name. Which block should stop it before it does damage?"),
    ("auth", "Which block decides who is allowed to do what?"),
    ("config", "Where do secrets and settings, like a database URL, live so they stay out of the code?"),
    ("errors", "Something fails halfway through. Which block makes sure the user gets a clear message instead of a crash?"),
    ("logic", "Which block holds the rules of your app that are neither routing nor storage?"),
    ("tests", "Which block proves a change did not break the app?"),
    ("deploy", "Which block gets this app running on a server other than your laptop?"),
]

CHIPS = {
    "model": [
        "I kept {name} small on purpose: only the fields the app actually reads, filters or shows, so queries stay simple.",
        "I split related data into separate models so nothing is duplicated and an update only has to happen in one place.",
        "I kept things that are always read together inside one model to avoid extra lookups, even if some data repeats.",
        "I'm not fully sure yet. I started with a simple structure and would change it once I know how the data is queried.",
    ],
    "finding": [
        "It was the fastest way to get the feature working first. I know it's a shortcut and I would harden it before real users.",
        "I wasn't aware of the risk. Now I understand it and would fix it by adding the check or limit the review describes.",
        "It was a trade-off: simpler code now over handling every edge case, because the app is small and still a prototype.",
        "I would redo it by moving that logic into its own function and covering it with a test so the behaviour stays safe.",
    ],
    "stack": [
        "I picked it because I already know it well, so I could build and debug faster than with an unfamiliar tool.",
        "It has strong libraries and community help for this kind of app, which saved time on routing, validation and storage.",
        "I compared it with an alternative and chose it for simplicity. I'd switch if the app needed more scale or different guarantees.",
        "A course or tutorial used it and I followed that to learn. I understand the basics but not every trade-off yet.",
    ],
    "scale": [
        "The database queries would slow down first, so I'd add indexes and pagination before anything else.",
        "A single server would become the limit, so I'd run more copies behind a load balancer and keep the app stateless.",
        "Slow work like emails or reports would block requests, so I'd move it to a background queue.",
        "I haven't load-tested it yet. I'd measure first, find the real bottleneck, and fix that instead of guessing.",
    ],
    "structure": [
        "I separated routes, data models and logic so each file has one job and I can change one without breaking the others.",
        "Separate blocks make testing easier: I can test the logic without starting the whole server.",
        "It grows better: new features add new files instead of making one huge file nobody wants to open.",
        "I grouped files by whatever I was building at the time, and I'd reorganise them as the project grows.",
    ],
}
WHY_HINT = "Name one thing you chose, one alternative you did not, and what you gained or gave up. Two sentences is enough."


def _first(items):
    return items[0] if items else None


def build_blocks(S):
    sig, cfg = S.get("signals", {}), S.get("config", {})
    routes, models, funcs = S["routes"], S["models"], S["functions"]
    lang = {f["path"]: f["lang"] for f in S["files"]}
    main_lang = lang.get(routes[0]["file"]) if routes else None
    route_at = {(r["file"], r["line"]) for r in routes}
    fn_files = Counter(f["file"] for f in funcs if (f["file"], f["line"]) not in route_at and (not main_lang or lang.get(f["file"]) == main_lang))
    top_logic = fn_files.most_common(1)
    loc = lambda x: (x["file"], x["line"]) if x else (None, None)  # noqa: E731
    found = {}
    if routes:
        found["entry"] = (*loc(routes[0]), f"{len(routes)} route(s): " + ", ".join(f"{r['method']} {r['path'] or '/'}" for r in routes[:4]))
    if sig.get("validation"):
        found["validation"] = (*loc(sig["validation"]), "Request data is checked with a schema or validator.")
    if sig.get("auth") or sig.get("password_hash"):
        a = sig.get("auth") or sig.get("password_hash")
        found["auth"] = (*loc(a), "Token or password handling" + (" with hashing." if sig.get("password_hash") else "."))
    if top_logic:
        found["logic"] = (top_logic[0][0], next(f["line"] for f in funcs if f["file"] == top_logic[0][0]), f"{sum(fn_files.values())} helper function(s), most in {top_logic[0][0]}")
    if models:
        found["models"] = (*loc(models[0]), f"{len(models)} model(s): " + ", ".join(m["name"] for m in models[:4]))
    if sig.get("db"):
        found["db"] = (*loc(sig["db"]), "Talks to the database.")
    if sig.get("env_usage"):
        found["config"] = (*loc(sig["env_usage"]), "Reads settings from environment variables.")
    if sig.get("error_handling"):
        found["errors"] = (*loc(sig["error_handling"]), "Handles failures and returns clear errors.")
    if S["tests"]:
        found["tests"] = (S["tests"][0], 1, f"{len(S['tests'])} test file(s)")
    deploy = [k for k in ("dockerfile", "ci", "deploy_file") if cfg.get(k)]
    if deploy:
        found["deploy"] = (None, None, "Found: " + ", ".join(deploy).replace("deploy_file", "deploy config").replace("ci", "CI workflow"))
    if cfg.get("readme_chars"):
        found["docs"] = ("README", 1, f"README with {cfg['readme_chars']} characters.")
    if len(found) < 5 and S["files"]:
        f0 = S["files"][0]
        found["source"] = (f0["path"], 1, f"{len(S['files'])} source file(s) in {', '.join(S['languages'])}")
    blocks = []
    for k in FLOW:
        if k in found:
            f, ln, summary = found[k]
            blocks.append({"id": k, "label": LABELS[k], "file": f, "line": ln, "summary": summary, "role": ROLES[k]})
    return blocks


def _q(i, kind, question, **kw):
    return {"id": f"q{i}", "kind": kind, "question": question, "attempts": 0, "hinted": False, "answer": None, "grade": None, "status": "open", **kw}


def build_viva(findings, S):
    blocks = build_blocks(S)
    ids = {b["id"] for b in blocks}
    qs = []
    taken = set()
    for key, text in BLOCK_QS:
        if len(qs) >= 3 or len(blocks) < 4:
            break
        bid = key.rstrip("!")
        if bid not in ids or bid in taken or (key.endswith("!") and "db" in ids):
            continue
        taken.add(bid)
        b = next(x for x in blocks if x["id"] == bid)
        qs.append(_q(len(qs) + 1, "block", text, answer_block=bid, focus_block=bid, file=b["file"], line=b["line"], hint=f"Clue: {b['role']}"))
    why = []
    if S["models"] and "models" in ids:
        m = S["models"][0]
        why.append(("model", f"Why this set of fields for {m['name']}? What did you store in it, and what did you deliberately leave out?", "models", m["file"], m["line"], {"name": m["name"]}))
    top = next((f for f in sorted(findings, key=lambda f: (not f["verified"], -f["confidence"]))), None)
    if top:
        why.append(("finding", f"The review flagged \"{top['title']}\". Why did you build it this way, and what would you do differently?", None, top["file"], top["line_start"], {}))
    lang = max(S["languages"], key=S["languages"].get) if S["languages"] else "this language"
    why.append(("stack", f"Why did you choose {lang} and this set of libraries for this project?", "entry" if "entry" in ids else blocks[0]["id"], None, None, {}))
    why.append(("structure", "Why did you organise the project into these blocks and files instead of one big file?", "logic" if "logic" in ids else blocks[0]["id"], None, None, {}))
    why.append(("scale", "If 100 times more people used this app tomorrow, what would break first, and how would you fix it?", "db" if "db" in ids else blocks[0]["id"], None, None, {}))
    for kind, text, focus, f, ln, fmt in why:
        if len(qs) >= 5:
            break
        qs.append(_q(len(qs) + 1, "why", text, answer_block=None, focus_block=focus, file=f, line=ln, hint=WHY_HINT, options=[c.format(**fmt) if fmt else c for c in CHIPS[kind]], chip_kind=kind))
    for q in qs:
        q.setdefault("options", [])
        q["finding_id"] = None
    if top:
        for q in qs:
            if q.get("chip_kind") == "finding":
                q["finding_id"] = top["id"]
    return {"map": blocks, "questions": qs}


def eliminated(q, blocks):
    wrong = [b["id"] for b in blocks if b["id"] != q["answer_block"] and b["id"] not in q.get("wrong", [])]
    return wrong[:2] if len(wrong) > 2 else wrong[:1]


def finalize(q, raw, verdict, feedback, missing=""):
    score = max(0.0, round(raw - (HINT_COST if q["hinted"] else 0), 2))
    q["grade"] = {"score": score, "verdict": verdict, "feedback": feedback, "missing_concept": missing}
    q["status"] = "skipped" if verdict == "skipped" else "answered"
    return q


def apply_block_pick(q, block_id, blocks):
    right = block_id == q["answer_block"]
    q["attempts"] += 1
    ans = next(b for b in blocks if b["id"] == q["answer_block"])
    if right:
        q["answer"] = block_id
        return finalize(q, 1.0 if q["attempts"] == 1 else RETRY_SCORE, "solid" if q["attempts"] == 1 else "partial",
                        f"Right block: {ans['label']}. {ans['role']}")
    q.setdefault("wrong", []).append(block_id)
    if q["attempts"] >= 2:
        return finalize(q, 0.0, "weak", f"The answer was {ans['label']}. {ans['role']}", ans["label"])
    return q


def skip(q, blocks):
    ans = next((b for b in blocks if b["id"] == q["answer_block"]), None)
    msg = f"Skipped. The answer was {ans['label']}: {ans['role']}" if ans else "Skipped. Worth thinking through before an interview: no points for this one."
    return finalize(q, 0.0, "skipped", msg, ans["label"] if ans else "")


GRADE_WHY = (
    "You grade a student's answer to an 'approach' question in a code viva: WHY they chose a design, not what each line does. "
    "Grade the reasoning, not code trivia. Accept informal language and Hinglish. Honest admissions of a shortcut or a trade-off are acceptable "
    "and earn partial or good credit. Scoring: 0.4 to 0.6 for a coherent, on-topic reason; 0.7 to 0.85 if it names a concrete trade-off or "
    "refers to this project; 0.9 to 1.0 if it also mentions an alternative that was considered. Below 0.3 only for off-topic, empty, or "
    "contradictory answers. The student was offered starter sentences to tap. An answer that is exactly or almost exactly a starter sentence "
    "is on-topic and earns 0.6 (choosing a sensible approach shows understanding); adding their own project-specific detail or an alternative lifts it to 0.8 to 1.0. "
    "Output JSON: {\"score\":float 0..1,\"verdict\":\"solid|partial|weak\",\"feedback\":str (2 sentences, kind and candid),"
    "\"missing_concept\":str (the one idea to add, or empty)}"
)


async def grade_why(q, finding, answer):
    ctx = f"\nRelated review finding: {finding['title']}. {finding['explanation']}" if finding else ""
    where = f" ({q['file']}:{q['line']})" if q.get("file") else ""
    starters = "\n".join(f"- {o}" for o in q.get("options", []))
    prompt = f"Question{where}: {q['question']}{ctx}\n\nStarter sentences offered:\n{starters}\n\nStudent answer:\n{answer}"
    try:
        out = await llm_json(GRADE_WHY, prompt)
        score = max(0.0, min(1.0, float(out.get("score", 0))))
        return round(score, 2), out.get("verdict", "partial"), str(out.get("feedback", "")), str(out.get("missing_concept", ""))
    except Exception:
        return None


def public_viva(v):
    qs = []
    for q in v["questions"]:
        done = q["status"] != "open"
        d = {k: val for k, val in q.items() if k not in ("answer_block", "hint")}
        if q["hinted"]:
            d["hint"] = q["hint"]
        if done:
            d["answer_block"] = q.get("answer_block")
        elif q["kind"] == "block":
            d.pop("focus_block", None)
            d["file"] = d["line"] = None
        qs.append(d)
    return {**{k: val for k, val in v.items() if k != "questions"}, "questions": qs}


def reset_viva(v):
    for q in v["questions"]:
        q.update(attempts=0, hinted=False, answer=None, grade=None, status="open")
        for k in ("wrong", "eliminated", "raw"):
            q.pop(k, None)
    v["resets"] = v.get("resets", 0) + 1
    return v
