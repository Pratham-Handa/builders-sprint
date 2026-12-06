import hashlib
import re
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import HTMLResponse, Response
from pydantic import BaseModel, Field

from llm import llm_json

CONCEPTS = {
    "entry": ("Routing and the request lifecycle", "How a request travels from the browser to your function and back."),
    "validation": ("Input validation", "Why bad data must be stopped at the door."),
    "auth": ("Authentication vs authorization", "Who you are versus what you may do."),
    "logic": ("Separating business logic", "Keeping rules away from routes and storage."),
    "models": ("Data modelling", "Choosing the fields a record really needs."),
    "db": ("Why a database layer", "Where data lives when the app restarts."),
    "config": ("Config and secrets", "Settings and keys that never belong in code."),
    "errors": ("Error handling", "Turning failures into clear, safe responses."),
    "tests": ("Automated tests", "Proof that a change did not break anything."),
    "deploy": ("Deploying beyond your laptop", "Making the app run the same everywhere."),
    "docs": ("A README that helps", "The first page a recruiter reads."),
}
INTERESTS = ["Cricket", "Bollywood", "Mumbai local trains", "Street food", "Gaming", "Anime", "Kirana store", "Music"]
DEPTHS = {"quick": "a quick, friendly explanation (about 120 words of plain explanation)", "deep": "a deeper explanation including why it exists, one common mistake and one trade-off (about 220 words of plain explanation)"}

SYSTEM = """You are the Wingtern mascot, a warm, concise teacher for Indian CS/IT/BCA/MCA students preparing for SDE-1 internships.
Teach one software concept using an analogy from the student's own interest. Be honest that analogies leak.
Return JSON with keys:
title (string),
plain (string, plain-language explanation, no jargon left unexplained),
analogy_intro (string, 2-3 sentences mapping the concept to the interest),
fits (array of 3 strings, each 'interest-thing -> concept-thing' showing where the analogy works),
breaks (array of 2 strings, each saying where the analogy stops being true and what the real concept does instead),
mermaid (string, a Mermaid diagram of the concept itself; use 'flowchart LR' or 'flowchart TD', at most 8 nodes, node ids like A,B,C, every label in double quotes like A["Browser"], no other syntax features, no styling),
check (object: question string, options array of exactly 3 strings, answer_index integer 0-2, why string).
No markdown fences inside strings."""


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60]


def clean_mermaid(m):
    m = (m or "").replace("```mermaid", "").replace("```", "").strip()
    return m if re.match(r"^(flowchart|graph)\s+(LR|TD|TB|RL)\b", m) else ""


def validate(j):
    chk = j.get("check") or {}
    opts = [str(o) for o in (chk.get("options") or [])][:3]
    ai = chk.get("answer_index")
    if len(opts) != 3 or ai not in (0, 1, 2) or not j.get("plain") or len(j.get("fits") or []) < 2:
        raise ValueError("lesson shape invalid")
    return {"title": str(j.get("title") or "")[:120], "plain": str(j["plain"]), "analogy_intro": str(j.get("analogy_intro") or ""),
            "fits": [str(x) for x in j["fits"]][:4], "breaks": [str(x) for x in (j.get("breaks") or [])][:3], "mermaid": clean_mermaid(j.get("mermaid")),
            "check": {"question": str(chk.get("question") or ""), "options": opts, "answer_index": ai, "why": str(chk.get("why") or "")}}


class LessonIn(BaseModel):
    concept: str = Field(min_length=2, max_length=80)
    interest: str = Field(default="Everyday life", min_length=1, max_length=40)
    depth: str = Field(default="quick", pattern="^(quick|deep)$")


class PrefsIn(BaseModel):
    intent: str = Field(pattern="^(learn|understand|build)$")
    interests: List[str] = Field(default=[], max_length=5)


class ProgressIn(LessonIn):
    state: str = Field(pattern="^(saved|skipped|done)$")
    correct: Optional[bool] = None


def concept_title(raw):
    c = CONCEPTS.get(raw.strip().lower())
    return c[0] if c else raw.strip()


async def learning_stats(db, uid):
    from datetime import datetime, timedelta, timezone
    items = await db.lesson_progress.find({"user_id": uid, "state": "done"}, {"_id": 0, "done_at": 1, "updated_at": 1}).to_list(500)
    days = set()
    for i in items:
        try:
            days.add(datetime.fromisoformat(i.get("done_at") or i["updated_at"]).date())
        except Exception:
            pass
    today = datetime.now(timezone.utc).date()
    d = today if today in days else today - timedelta(days=1)
    streak = 0
    while d in days:
        streak += 1
        d -= timedelta(days=1)
    return {"lessons_done": len(items), "streak_days": streak}


def make_router(db, get_profile, now):
    r = APIRouter(prefix="/api/learn")

    @r.put("/prefs")
    async def prefs(body: PrefsIn, p: dict = Depends(get_profile)):
        interests = [i.strip()[:40] for i in body.interests if i.strip()]
        await db.profiles.update_one({"user_id": p["user_id"]}, {"$set": {"learn": {"intent": body.intent, "interests": interests, "at": now()}}})
        return {"ok": True}

    async def suggestions(p):
        out, seen = [], set()
        subs = await db.submissions.find({"user_id": p["user_id"], "status": "done"}, {"_id": 0, "viva": 1, "created_at": 1}).sort("created_at", -1).to_list(5)
        for s in subs[:1]:
            for q in (s.get("viva") or {}).get("questions", []):
                g = q.get("grade")
                if g and g.get("score", 1) < 0.8 and q.get("kind") == "block" and q.get("answer_block") in CONCEPTS and q["answer_block"] not in seen:
                    seen.add(q["answer_block"])
                    out.append({"concept": q["answer_block"], "title": CONCEPTS[q["answer_block"]][0], "reason": "Viva: worth a second look"})
        for sk in p.get("claimed_skills", [])[:12]:
            if sk.lower() not in seen and len(out) < 6 and not any(sk.lower() == o["title"].lower() for o in out):
                out.append({"concept": sk, "title": sk, "reason": "On your resume. Know it cold."})
        return out[:6]

    @r.get("/home")
    async def home(p: dict = Depends(get_profile)):
        items = await db.lesson_progress.find({"user_id": p["user_id"]}, {"_id": 0, "user_id": 0}).sort("updated_at", -1).to_list(50)
        return {"learn": p.get("learn"), "interests": INTERESTS, "concepts": [{"id": k, "title": v[0], "blurb": v[1]} for k, v in CONCEPTS.items()],
                "suggested": await suggestions(p), "progress": items, "stats": await learning_stats(db, p["user_id"])}

    @r.post("/lesson")
    async def lesson(body: LessonIn, p: dict = Depends(get_profile)):
        title = concept_title(body.concept)
        key = hashlib.sha1(f"{slug(title)}|{slug(body.interest)}|{body.depth}".encode()).hexdigest()[:20]
        doc = await db.lessons.find_one({"key": key}, {"_id": 0})
        cached = bool(doc)
        if not doc:
            prompt = f"Concept: {title}\nStudent interest: {body.interest}\nDepth: {DEPTHS[body.depth]}"
            last = None
            for _ in range(2):
                try:
                    content = validate(await llm_json(SYSTEM, prompt))
                    break
                except Exception as exc:
                    last = exc
            else:
                raise HTTPException(502, f"Could not prepare this lesson right now. Please try again. ({last})")
            doc = {"key": key, "concept": title, "interest": body.interest, "depth": body.depth, "content": content, "created_at": now(), "served": 0}
            await db.lessons.update_one({"key": key}, {"$setOnInsert": doc}, upsert=True)
            doc = await db.lessons.find_one({"key": key}, {"_id": 0})
        await db.lessons.update_one({"key": key}, {"$inc": {"served": 1}})
        await db.lesson_progress.update_one({"user_id": p["user_id"], "key": key}, {"$setOnInsert": {"state": "saved", "created_at": now()}, "$set": {
            "concept": body.concept, "title": title, "interest": body.interest, "depth": body.depth, "updated_at": now()}}, upsert=True)
        prog = await db.lesson_progress.find_one({"user_id": p["user_id"], "key": key}, {"_id": 0, "user_id": 0})
        return {"key": key, "lesson": doc["content"], "title": title, "interest": body.interest, "depth": body.depth, "cached": cached, "state": prog["state"]}

    @r.post("/progress")
    async def progress(body: ProgressIn, p: dict = Depends(get_profile)):
        title = concept_title(body.concept)
        key = hashlib.sha1(f"{slug(title)}|{slug(body.interest)}|{body.depth}".encode()).hexdigest()[:20]
        res = await db.lesson_progress.update_one({"user_id": p["user_id"], "key": key}, {"$set": {"state": body.state, "correct": body.correct, "updated_at": now(), **({"done_at": now()} if body.state == "done" else {})}})
        if not res.matched_count:
            raise HTTPException(404, "Open the lesson first.")
        return {"ok": True}

    @r.get("/public/{key}")
    async def public_lesson(key: str):
        doc = await db.lessons.find_one({"key": key}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Lesson not found.")
        return {"key": key, "title": doc["concept"], "interest": doc["interest"], "depth": doc["depth"], "lesson": doc["content"]}

    @r.get("/public/{key}/card.png")
    async def lesson_card(key: str):
        import asyncio
        from share import render_lesson_card
        doc = await db.lessons.find_one({"key": key}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Lesson not found.")
        png = await asyncio.to_thread(render_lesson_card, doc)
        return Response(png, media_type="image/png", headers={"Cache-Control": "public, max-age=300"})

    @r.get("/public/{key}/share", response_class=HTMLResponse)
    async def lesson_share(key: str, request: Request):
        from share import lesson_share_html
        doc = await db.lessons.find_one({"key": key}, {"_id": 0})
        if not doc:
            raise HTTPException(404, "Lesson not found.")
        host = request.headers.get("x-forwarded-host") or request.headers["host"]
        proto = request.headers.get("x-forwarded-proto", "https").split(",")[0]
        return HTMLResponse(lesson_share_html(doc, key, f"{proto}://{host}"))

    return r
