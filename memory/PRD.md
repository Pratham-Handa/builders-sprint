# Wingtern V1: Placement Readiness Engine (PRD)

## Problem
Indian CS/IT students' resumes claim more than their GitHub proves. Wingtern reads real public repos, scores them against a fixed technical contract, and makes the student defend the code in a viva. Output: one honest /100 score tied to file and line.

## Users
Primary: CS/IT/BCA/MCA/B.Tech students prepping for SDE-1 internships/placements. Secondary (Phase 2): HOD/TPO accounts (admin email pratham.letsconnect@gmail.com recorded, no extra powers yet).

## Architecture
- Frontend: React (CRA/craco), Tailwind, shadcn, Clerk (`@clerk/react`). Brand: ink #121212, sun yellow #F9CF17, Source Serif 4 / Plus Jakarta Sans / JetBrains Mono. Mascot + logo hosted via public asset URLs (`components/wt/brand.js`).
- Backend: FastAPI (`server.py`, `pipeline.py`, `analyzer.py`, `contracts.py`, `llm.py`, `clerk_auth.py`), MongoDB (profiles, submissions, github_cache).
- Auth: Emergent-managed Clerk (email + Google).
- AI: Emergent LLM key via emergentintegrations, claude-haiku-5-5 (3 parallel reviewers, resume extraction, viva grading, LinkedIn draft).
- Repo reading: github.com archive zip (no API limit). GitHub profile scan: GitHub REST API, cached 6h per username, optional `GITHUB_TOKEN` env.

## Implemented (2026-12-06)
- Onboarding (4 steps): DPDP gate, resume PDF (in-memory, discarded) or manual, GitHub profile parse, "Why Wingtern" intro + optional project goal. Starter Mission removed; users build anything.
- Reality Check: claimed skills vs proof from GitHub languages + parsed repo code.
- 6 fixed contracts (3-5 visible rubric checks each, deterministic detectors).
- Repo review pipeline: zip fetch -> structural parse (py/js/java) -> 3 reviewers in parallel -> grounding + confidence gate (>=70% verified; quote-match downgrade) -> score.
- Score: 4 pillars x25, unverified capped at 60 until viva passed, delta, internship bar 60 (seeded sample), Next Unlock.
- Inspector (dark) with Progressive Hint Ladder (skipping to fix costs 2 pts), Viva Defense (2 attempts, best grade kept), Verified Profile `/p/:handle` (publish gated server-side on >=1 verified milestone), LinkedIn draft.
- Rebrand to logo/mascot (yellow hero, outlined cards, hard-shadow buttons, pop/rise animations).
- Fixed: first-request profile race, consent bypass via /api/spark, publish gating, inspector overflow, mobile layout.

## Implemented (2026-12-06, round 2)
- Viva rebuilt around approach, not code lines: repo is turned into a block map (Routes, Input Checks, Auth, Logic, Models, DB, Config, Errors, Tests, Deploy, Docs) shown as a zigzag flowchart of clickable tiles (`components/wt/VivaMap.jsx`, `backend/viva.py`). 5 questions: 3 "tap the block" (deterministic) + 2 "why did you choose this" (AI-graded leniently, tap-to-fill starter sentences). Each question 5 pts, hint -1.5, skip -5 (reveals answer), second block try worth 3, pass mark 15/25, 2 retakes after a fail. Cleared blocks fade out Tetris-style. Old-format vivas are lazily rebuilt if ungraded.
- Reality Check list is now filterable cards (Proven / Needs proof / Can't check collapsed).
- Sign-in panel overlay fixed (logo bg matched, mascot in flow); landing mascot spacing fixed.
- Demo seed: `/p/demo-student` public sample profile (84.2 verified, seeded at startup from `backend/demo_seed.json`) + "Open the sample student" button on onboarding and Mission that copies a verified sample review into the user's account (`POST /api/demo/load`).
- Mission shows a note when the GitHub repo list is unavailable (paste field always works).

## Implemented (2026-12-06, round 3)
- Viva Replay: per-question points, cost tags (hint, skip, second try), revealed answers, and "Study these next" cards with a search link (`components/wt/VivaReplay.jsx`).
- Share Card: server-rendered 1200x630 PNG (`backend/share.py`, `GET /api/public/{handle}/card.png`), link-preview page with OG tags (`GET /api/share/{handle}`), LinkedIn/WhatsApp/download/copy buttons on profile settings and public profile.
- Judge Mode: 30-second guided tour over the sample student (score, inspector, viva, profile) via `?tour=N&sid=` coach card; entry points on onboarding, Mission, header and landing.
- GitHub Connect + auto-review bot: deferred until the user creates a GitHub OAuth App (client ID/secret). Decided: Connect GitHub AFTER sign-in (not a sign-in replacement); bot re-runs the review on push and shows it in Wingtern only.

## Implemented (2026-12-06, round 4: mascot learning, events, landing)
- Onboarding: new "Goal" step (learn / understand deeply / build something that stands out + up to 3 interests) and a final "What would you like to do first?" mascot screen (Teach me a concept | Scan my repo now). Neither blocks the other. Prefs saved by `PUT /api/learn/prefs`.
- Mascot-led lessons (no chatbot UI): `/app/learn` (interest chips, quick/deep, suggestions from viva gaps + unproven resume skills, building-block grid, free topic, Saved lessons) and `/app/learn/lesson` (plain words, analogy, where it fits, where it breaks, Mermaid diagram, quick check). Backend `backend/learn.py`; lessons cached in `lessons` by concept+interest+depth (repeat = 0 AI cost, ~0.25s). Progress in `lesson_progress` (saved/skipped/done). Skip returns to Mission, which shows "Pick up: <lesson>". Entry points: nav "Learn", Mission strip, Reality Check "Learn this first", Viva Replay "Explain it my way".
- Events: `backend/events.py`, pages `/events`, `/events/:id` (public), `/app/events/new`. Organiser imports by link (SSRF-guarded fetch + AI extract), poster image (read once, not stored) or form; edits before publish. Attend toggle. Verified attendees = public profile + verified submission whose skill_evidence matches event skills. Seeded sample event `sample-meetup` with the demo student.
- Landing: lesson preview, events section, "Why not ChatGPT/Claude/Gemini" table, on-the-ground section, built-with-Emergent section, final CTA.
- Verified by curl + Playwright screenshots (no testing agent, per user preference). Not covered: event edit after publishing (delete only), mobile pass of Learn/Events pages.

## Implemented (2026-12-06, round 5: Inspector rebuilt, event edit, streaks)
- Code-to-Viva Inspector rebuilt (`pages/Inspector.jsx`): light theme inside the app Shell, three pillar tabs (Code Structure = Core, API & DB Hygiene = Add-on, Production Readiness = Add-on) with plain-language "Quick checks" (`DETECTOR_HELP` in contracts.py) and per-problem What's wrong / Why it matters / How to fix (numbered steps). Code is hidden behind "Show me where in the code". Hint ladder and its 2-pt penalty removed. Reviewer prompts now return `problem`, `why_it_matters`, `fix_steps` in plain words; old submissions are upgraded once via `GET /submissions/:id?plain=1`. Findings under 0.4 confidence are dropped; duplicates across reviewers collapse. Scoring formula unchanged (Add-on is a label; verified status still comes only from the viva).
- Events: owners can Edit (`/app/events/:id/edit`), Unpublish / Publish again (`POST /api/events/:id/status`), see "Your events" (`GET /api/events/mine`). Skills edits change verified-attendee badges immediately.
- Learning streak: `learning_stats` (lessons done + day streak) on public profile card, `/app/learn` chip; demo student seeded with 4 lessons, 3-day streak.
- Mobile pass: event import tabs labelled; Learn/Lesson/Events/Inspector checked at 390px.
- Tested by testing agent: /app/test_reports/iteration_3.json and iteration_4.json (all passing).

## Implemented (2026-12-06, round 6)
- Scoring v2: Core out of 70 = (Structure + Viva raw) x1.4, add-on bonus up to +30 = (Hygiene + Production raw) x0.6; unverified still capped at 60; verified only via the viva. `compute_score` in pipeline.py, `PILLAR_SCALE` in contracts.py, UI helpers `PILLAR_META`/`scaled` in ui.jsx. Old submissions migrated at startup.
- Fix checklist: tick "I fixed this one" per problem (`POST /submissions/:id/findings/:fid/fixed`), "Re-run my review" (`POST /submissions` with `rerun_of`, same repo + milestone only, passed viva and hint penalty carried over). Score page shows rerun-card (prev -> new, gone / still there / new). `compare_runs` in pipeline.py.
- Share a lesson: after "Mark as done", card PNG with drawn diagram (`/api/learn/public/:key/card.png`), LinkedIn / WhatsApp / image / copy link, OG share page and public `/l/:key` page.
- Event reminders (in-app only): header bell + Mission card for upcoming events matching verified skills (`/api/events/for-me`, `/for-me/read`).
- Tested: /app/test_reports/iteration_5.json (all features pass). NOT verified live: real GitHub review + re-run and the viva carry-over, because the Emergent LLM key started returning authentication errors / 502 during this session.

## Implemented (2026-12-06, round 7)
- In-app Delete account: `DELETE /api/account` (deletes the Clerk user via Backend API, purges profile/submissions/lessons/events/attendees, tombstones the id in `deleted_users`), UI in /app/profile (type DELETE). Fixes Clerk's own "Manage account > Delete" authentication error on the dev instance.
- All 30 preview Clerk accounts and their data wiped at user's request (demo student + sample event kept). Live (published) accounts live in a separate Clerk instance and cannot be reached from the preview backend.
- Opportunities (static demo, like events): `/opportunities`, `GET /api/opportunities` with type filters and verified-skill match, sorted by match ratio; Apply disabled (demo). Tested: iteration_9.json and iteration_10.json.

## Roadmap decided with user
1. Core (done above). 2. Wingtern Lens: DONE (video explainers not built). 3. Events: DONE (round 4).

## Backlog
- P0: set `GITHUB_TOKEN` (5000/h) for reliable GitHub profile scans/repo picker on demo day (backend already reads it).
- P1: Sign in with GitHub (OAuth app) + private repos + GitHub bot (auto review on push); atomic running-review lock.
- P2 (Phase 2): HOD/TPO accounts, cohort invite codes, batch analytics, NAAC evidence PDF.
- P3: commit-level history, more stacks/contracts, outbound practice links, recruiter search, calibrate weights/benchmark on real repos.

## Tests
`/app/test_reports/iteration_1.json`, `iteration_2.json`; backend pytest in `/app/backend/tests/`.
