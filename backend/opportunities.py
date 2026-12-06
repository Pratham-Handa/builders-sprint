from typing import Optional

from fastapi import APIRouter, Depends

from pipeline import normalize_skill

TYPES = ["internship", "job", "hackathon", "scholarship"]

OPPS = [
    ("op-1", "internship", "SDE Intern, Backend", "Sample Pay Co.", "Bengaluru (hybrid)", "Rs 30,000 / month", "2027-01-15", ["Python", "FastAPI", "SQL"], "Build and own small API features with a mentor. Open to 2027 and 2028 graduates."),
    ("op-2", "internship", "Frontend Intern", "Sample Cart Labs", "Remote", "Rs 20,000 / month", "2027-01-31", ["React", "JavaScript"], "Ship UI components for a shopping app used by thousands of students."),
    ("op-3", "job", "Associate Software Engineer (SDE-1)", "Sample Bank Tech", "Pune", "Rs 8-10 LPA", "2027-02-10", ["Python", "Docker", "SQL"], "Campus hiring for the payments platform team. Includes 6 weeks of paid onboarding."),
    ("op-4", "job", "Junior Full-Stack Developer", "Sample Studio", "Hyderabad", "Rs 6-8 LPA", "2027-02-28", ["React", "Node.js", "MongoDB"], "Small product team. You will touch everything from the database to the button colour."),
    ("op-5", "internship", "DevOps Intern", "Sample Cloud Works", "Chennai (on-site)", "Rs 25,000 / month", "2027-01-20", ["Docker", "Linux", "GitHub Actions"], "Help move deployments from manual steps to automated pipelines."),
    ("op-6", "hackathon", "Campus Build Sprint 36 hrs", "Sample Developer Club", "Online", "Prizes up to Rs 1,00,000", "2026-12-28", ["Python", "React", "Docker"], "Build something that solves a campus problem. Teams of 2 to 4. Verified Wingtern profiles get fast-track judging."),
    ("op-7", "scholarship", "First-Gen Engineers Scholarship", "Sample Foundation", "India", "Rs 75,000 one-time", "2027-03-05", ["Python"], "For first-generation college students in CS or IT. Needs one verified project."),
    ("op-8", "internship", "Data Intern", "Sample Analytics", "Remote", "Rs 18,000 / month", "2027-02-05", ["Python", "SQL", "Pandas"], "Clean data, build dashboards and write down what you found."),
]


def make_router(db, optional_uid):
    r = APIRouter(prefix="/api/opportunities")

    @r.get("")
    async def listing(uid: Optional[str] = Depends(optional_uid)):
        mine = set()
        if uid:
            async for s in db.submissions.find({"user_id": uid, "status": "done", "score.verified": True}, {"_id": 0, "skill_evidence": 1}):
                mine |= {normalize_skill(k).lower() for k in (s.get("skill_evidence") or {})}
        out = []
        for oid, typ, title, company, loc, pay, deadline, skills, about in OPPS:
            have = [k for k in skills if normalize_skill(k).lower() in mine]
            out.append({"id": oid, "type": typ, "title": title, "company": company, "location": loc, "pay": pay, "deadline": deadline, "skills": skills,
                        "about": about, "sample": True, "matched": have, "missing": [k for k in skills if k not in have], "signed_in": bool(uid), "verified": bool(mine)})
        out.sort(key=lambda o: (-len(o["matched"]) / len(o["skills"]), -len(o["matched"]), o["deadline"]))
        return {"types": TYPES, "items": out}

    return r
