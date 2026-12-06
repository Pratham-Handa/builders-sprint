import asyncio
import base64
import html as htmllib
import ipaddress
import json
import re
import socket
import uuid
from typing import List, Optional
from urllib.parse import urlparse

import requests
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from llm import llm_json
from pipeline import normalize_skill

EXTRACT_SYSTEM = """You extract tech event details for a student community board. Return JSON with keys:
title (string), description (string, max 400 chars, plain text), starts_at (string like '2026-12-20 10:00 IST' or '' if unknown),
location (string, 'Online' if virtual, '' if unknown), is_listing (boolean, true if the page lists MANY events instead of describing one), skills (array of up to 6 programming/tech skills an attendee would use or learn, e.g. 'Python','React','Docker'). Never invent facts not in the source."""


class EventIn(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    description: str = Field(default="", max_length=800)
    starts_at: str = Field(default="", max_length=60)
    location: str = Field(default="", max_length=140)
    url: str = Field(default="", max_length=400)
    skills: List[str] = Field(default=[], max_length=8)
    source: str = Field(default="form", pattern="^(form|link|image)$")


class StatusIn(BaseModel):
    published: bool


class LinkIn(BaseModel):
    url: str = Field(min_length=8, max_length=400)


def safe_fetch(url):
    u = urlparse(url)
    if u.scheme not in ("http", "https") or not u.hostname:
        raise HTTPException(400, "Paste a full link starting with https://")
    for info in socket.getaddrinfo(u.hostname, None):
        ip = ipaddress.ip_address(info[4][0])
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(400, "That link cannot be read.")
    r = requests.get(url, timeout=12, headers={"User-Agent": "Mozilla/5.0 (compatible; WingternBot/1.0)"}, stream=True, allow_redirects=True)
    raw = r.raw.read(600_000, decode_content=True)
    if r.status_code >= 400:
        raise HTTPException(422, "That page did not open. Try the poster image or the form instead.")
    return raw.decode(r.encoding or "utf-8", errors="ignore")


def page_digest(doc):
    bits = []
    for m in re.findall(r'<meta[^>]+(?:property|name)=["\'](?:og:title|og:description|description|twitter:title)["\'][^>]*content=["\']([^"\']*)', doc, flags=re.I):
        bits.append(htmllib.unescape(m))
    t = re.search(r"<title[^>]*>(.*?)</title>", doc, flags=re.I | re.S)
    if t:
        bits.append(htmllib.unescape(t.group(1)))
    for m in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', doc, flags=re.I | re.S):
        bits.append(m[:2500])
    body = re.sub(r"<(script|style|noscript)[^>]*>.*?</\1>", " ", doc, flags=re.I | re.S)
    body = htmllib.unescape(re.sub(r"<[^>]+>", " ", body))
    bits.append(re.sub(r"\s+", " ", body)[:3500])
    return "\n".join(bits)[:7000]


def clean_draft(j, source, url=""):
    skills, seen = [], set()
    for s in (j.get("skills") or []):
        n = normalize_skill(str(s))[:30]
        if n and n.lower() not in seen:
            seen.add(n.lower())
            skills.append(n)
    return {"title": str(j.get("title") or "")[:140], "description": str(j.get("description") or "")[:800], "starts_at": str(j.get("starts_at") or "")[:60],
            "location": str(j.get("location") or "")[:140], "is_listing": bool(j.get("is_listing")), "url": url, "skills": skills[:8], "source": source}


def make_router(db, get_profile, optional_uid, now):
    r = APIRouter(prefix="/api/events")

    async def verified_skills_map(uids):
        out = {u: set() for u in uids}
        async for s in db.submissions.find({"user_id": {"$in": list(uids)}, "status": "done", "score.verified": True}, {"_id": 0, "user_id": 1, "skill_evidence": 1}):
            out[s["user_id"]] |= {normalize_skill(k).lower() for k in (s.get("skill_evidence") or {})}
        return out

    async def verified_skills(uid):
        return (await verified_skills_map([uid]))[uid]

    async def shape_many(evs, uid=None):
        ids = [e["id"] for e in evs]
        att = await db.event_attendees.find({"event_id": {"$in": ids}}, {"_id": 0}).to_list(5000)
        uids = {a["user_id"] for a in att}
        profs = {pr["user_id"]: pr async for pr in db.profiles.find({"user_id": {"$in": list(uids)}, "public": True}, {"_id": 0, "user_id": 1, "name": 1, "handle": 1, "university": 1})}
        vmap = await verified_skills_map(list(profs))
        out = []
        for e in evs:
            mine_att = [a for a in att if a["event_id"] == e["id"]]
            want = {normalize_skill(x).lower() for x in e.get("skills", [])}
            verified = []
            for a in mine_att:
                prof = profs.get(a["user_id"])
                matched = want & vmap.get(a["user_id"], set()) if prof else set()
                if matched:
                    verified.append({"name": prof["name"], "handle": prof["handle"], "university": prof.get("university"), "matched_skills": [x for x in e["skills"] if normalize_skill(x).lower() in matched]})
            row = {k: e.get(k) for k in ("id", "title", "description", "starts_at", "location", "url", "skills", "source", "status", "organizer", "sample")}
            row.update({"attending_count": len(mine_att), "verified_attendees": verified, "i_am_attending": any(a["user_id"] == uid for a in mine_att) if uid else False,
                        "mine": bool(uid and uid == e.get("owner_id"))})
            out.append(row)
        return out

    async def shape(e, uid=None, full=False):
        return (await shape_many([e], uid))[0]

    @r.post("/import/link")
    async def import_link(body: LinkIn, p: dict = Depends(get_profile)):
        try:
            doc = await asyncio.to_thread(safe_fetch, body.url.strip())
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(422, "Could not open that link. Try the poster image or the form instead.")
        digest = page_digest(doc)
        if len(digest) < 80:
            raise HTTPException(422, "That page has no readable details (it may need a login). Try the poster image or the form.")
        try:
            j = await llm_json(EXTRACT_SYSTEM, f"Event page content:\n{digest}")
        except Exception:
            raise HTTPException(502, "Could not read the event right now. Try again or use the form.")
        return clean_draft(j, "link", body.url.strip())

    @r.post("/import/image")
    async def import_image(file: UploadFile = File(...), p: dict = Depends(get_profile)):
        data = await file.read()
        if not data or len(data) > 5_000_000 or not (file.content_type or "").startswith("image/"):
            raise HTTPException(400, "Upload a poster image (PNG, JPG or WEBP) under 5 MB.")
        try:
            j = await llm_json(EXTRACT_SYSTEM, "Read this event poster and extract the details.", images=[base64.b64encode(data).decode()])
        except Exception:
            raise HTTPException(502, "Could not read that poster right now. Try again or use the form.")
        return clean_draft(j, "image")

    @r.post("")
    async def create(body: EventIn, p: dict = Depends(get_profile)):
        eid = uuid.uuid4().hex[:10]
        d = clean_draft(body.model_dump(), body.source, body.url.strip())
        d["title"] = body.title.strip()
        d.pop("is_listing", None)
        doc = {**d, "id": eid, "owner_id": p["user_id"], "organizer": p["name"], "status": "published", "created_at": now()}
        await db.events.insert_one(doc)
        return {"id": eid}

    @r.put("/{eid}")
    async def update(eid: str, body: EventIn, p: dict = Depends(get_profile)):
        e = await db.events.find_one({"id": eid, "owner_id": p["user_id"]}, {"_id": 0})
        if not e:
            raise HTTPException(404, "Event not found.")
        d = clean_draft(body.model_dump(), e["source"], body.url.strip())
        d["title"] = body.title.strip()
        d.pop("source")
        d.pop("is_listing", None)
        await db.events.update_one({"id": eid}, {"$set": d})
        return {"id": eid}

    @r.delete("/{eid}")
    async def remove(eid: str, p: dict = Depends(get_profile)):
        res = await db.events.delete_one({"id": eid, "owner_id": p["user_id"]})
        if not res.deleted_count:
            raise HTTPException(404, "Event not found.")
        await db.event_attendees.delete_many({"event_id": eid})
        return {"ok": True}

    @r.get("/for-me")
    async def for_me(p: dict = Depends(get_profile)):
        from datetime import date
        mine = await verified_skills(p["user_id"])
        if not mine:
            return {"unread": 0, "items": [], "has_verified": False}
        seen = {x["event_id"] async for x in db.event_seen.find({"user_id": p["user_id"]}, {"_id": 0, "event_id": 1})}
        going = {x["event_id"] async for x in db.event_attendees.find({"user_id": p["user_id"]}, {"_id": 0, "event_id": 1})}
        items = []
        for e in await db.events.find({"status": "published", "owner_id": {"$ne": p["user_id"]}}, {"_id": 0, "id": 1, "title": 1, "starts_at": 1, "skills": 1}).to_list(200):
            m = re.search(r"(\d{4})-(\d{2})-(\d{2})", e.get("starts_at") or "")
            days = None
            if m:
                try:
                    days = (date(int(m[1]), int(m[2]), int(m[3])) - date.today()).days
                except ValueError:
                    days = None
                if days is not None and days < 0:
                    continue
            matched = [k for k in e.get("skills", []) if normalize_skill(k).lower() in mine]
            if not matched or e["id"] in going:
                continue
            items.append({"id": e["id"], "title": e["title"], "starts_at": e.get("starts_at"), "days_until": days, "matched_skills": matched, "unread": e["id"] not in seen})
        items.sort(key=lambda i: (i["days_until"] is None, i["days_until"] or 0))
        return {"unread": sum(i["unread"] for i in items), "items": items, "has_verified": True}

    @r.post("/for-me/read")
    async def read_all(p: dict = Depends(get_profile)):
        from pymongo import UpdateOne
        ops = [UpdateOne({"user_id": p["user_id"], "event_id": i["id"]}, {"$setOnInsert": {"at": now()}}, upsert=True) for i in (await for_me(p))["items"]]
        if ops:
            await db.event_seen.bulk_write(ops)
        return {"ok": True}

    @r.get("/mine")
    async def mine(p: dict = Depends(get_profile)):
        evs = await db.events.find({"owner_id": p["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
        return await shape_many(evs, p["user_id"])

    @r.post("/{eid}/status")
    async def set_status(eid: str, body: StatusIn, p: dict = Depends(get_profile)):
        res = await db.events.update_one({"id": eid, "owner_id": p["user_id"]}, {"$set": {"status": "published" if body.published else "draft"}})
        if not res.matched_count:
            raise HTTPException(404, "Event not found.")
        return {"status": "published" if body.published else "draft"}

    @r.get("")
    async def listing(uid: Optional[str] = Depends(optional_uid)):
        evs = await db.events.find({"status": "published"}, {"_id": 0}).sort("created_at", -1).to_list(100)
        return await shape_many(evs, uid)

    @r.get("/{eid}")
    async def one(eid: str, uid: Optional[str] = Depends(optional_uid)):
        e = await db.events.find_one({"id": eid}, {"_id": 0})
        if not e or (e.get("status") != "published" and e.get("owner_id") != uid):
            raise HTTPException(404, "Event not found.")
        return await shape(e, uid, True)

    @r.post("/{eid}/attend")
    async def attend(eid: str, p: dict = Depends(get_profile)):
        if not await db.events.find_one({"id": eid, "status": "published"}, {"_id": 1}):
            raise HTTPException(404, "Event not found.")
        key = {"event_id": eid, "user_id": p["user_id"]}
        if await db.event_attendees.find_one(key):
            await db.event_attendees.delete_one(key)
            return {"attending": False}
        await db.event_attendees.insert_one({**key, "at": now()})
        return {"attending": True}

    return r
