# Wingtern V1 — Placement Readiness Engine

A web app where a CS/IT student connects real GitHub code and gets an honest Placement Readiness Score with line-specific, AI-reviewed feedback.
Every score is earned by shipping code against a fixed technical contract, then defended in a short viva.

## Who it's for

- **Primary:** Indian CS/IT/BCA/MCA/B.Tech students preparing for SDE-1 internships and placements — especially the ones whose resume claims more than their GitHub shows.
- **Secondary (later phase):** College HODs and TPOs who need verifiable batch evidence. Confirmed out of scope for this build.

## Core features and experience

1. **Onboarding with a DPDP gate** — age confirmation and a plain-language privacy notice, then either a resume PDF upload or manual entry of degree, university and claimed stack. The resume is read once to extract claimed skills and is not kept.
2. **Problem Spark** — the student picks what they actually want to build, from a personal goal or a short list of relatable Indian/Mumbai example problems. This frames every later piece of feedback.
3. **GitHub Reality Check** — a side-by-side of skills claimed on the resume against what the GitHub code actually proves. Students with no repos get a Starter Mission instead of a failing grade.
4. **Fixed Technical Contracts** — a small set of milestone specs (REST API with auth, DB-backed CRUD, deployed service, etc.), each with 3–5 visible rubric checks and nothing else on screen.
5. **Repo review** — the student submits a repo for the active milestone. The code is parsed structurally first (files, routes, models, functions, tests, config), then three AI reviewers look at that structure in parallel: one for code structure, one for API/DB hygiene, one for production readiness. Each finding is tied to a real file and line, and carries a confidence level; low-confidence findings are shown as "unverified" rather than asserted as fact.
6. **Placement Readiness Score** — one number out of 100, broken into four pillars, shown as calm engineering telemetry with the delta ("+16 pts unlocked") rather than pass/fail. An internship benchmark line shows where the bar sits, and "Next Unlock" names the single highest-value thing to fix next.
7. **Split-Screen Code-to-Viva Inspector** — the signature screen. Left: the actual code snippet with the finding highlighted. Right: the confidence pill, the suggested fix, and the interview-style questions a reviewer would ask about exactly that code.
8. **Progressive Hint Ladder** — a stuck student gets a nudge first, then a repo-grounded explanation, then the concrete fix. Jumping straight to the answer costs score; working up the ladder does not.
9. **Viva Defense** — the student answers the generated questions in their own words. Answers are graded for conceptual grasp, not keyword matching. Passing the viva unlocks the verified portion of the score, so the score cannot be farmed by pasting someone else's repo.
10. **Verified Profile & LinkedIn draft** — a shareable public profile page showing verified milestones, score history and linked commits, plus a one-click copyable LinkedIn post draft written in the student's own voice.

## User flow

1. Land on a page that states the problem bluntly, sign in with email or Google.
2. Accept the DPDP gate → upload resume or enter details manually.
3. Pick a Problem Spark.
4. See the Resume-vs-GitHub gap scan and the first assigned milestone contract.
5. Build, then submit the repo — either by signing in with GitHub and choosing from a repo list, or by pasting any public repo URL.
6. Watch the review run (structural parse → three reviewers → confidence gate), typically under a minute.
7. Land on the Placement Score with the delta, the pillar breakdown and Next Unlock.
8. Open the Code-to-Viva Inspector, work findings one by one, use the Hint Ladder where stuck.
9. Answer the viva questions, pass, unlock verified points.
10. Publish the Verified Profile, copy the LinkedIn draft, move to the next milestone.

## UI/UX feel

Follows the brand blueprint exactly: a crisp, calm engineering tool, closer to Linear or GitHub than an EdTech portal.

- **Colour:** Deep Ocean Navy `#0A2540` for type and structure, Signal Emerald `#10B981` reserved strictly for verified states and positive deltas, Terminal Obsidian `#0B1117` for the code inspector canvas, Gallery Paper `#FFFFFF` for onboarding and profile surfaces. No purple gradients, no cartoon badges.
- **Type:** Bricolage Grotesque for headlines, Plus Jakarta Sans for body, JetBrains Mono for every score, delta, file path and confidence percentage.
- **Cognitive load:** progressive disclosure throughout. One active milestone, 3–5 rubric checks, one Next Unlock. Nothing else competes for attention.
- **Voice:** candid, grounded, zero-hype — a sharp senior engineer mentoring a junior. Limitations are stated in the product, not buried.
- Light mode for onboarding, score and profile; dark Terminal Obsidian for the inspector.

## Implementation phases

**Phase 1 — MVP (built now)**
Sign-in, DPDP gate, resume upload and skill extraction, Problem Spark, Resume-vs-GitHub gap scan, fixed technical contracts, repo submission by pasted public URL, structural parse + three-reviewer analysis with confidence gating, Placement Readiness Score with pillars and delta, Code-to-Viva Inspector, Progressive Hint Ladder, Viva Defense, Verified Profile page and LinkedIn draft.

**Phase 2 — College side**
HOD/TPO accounts, cohort invite codes, batch analytics, slow-vs-advanced learner detection, one-click NAAC Criterion 2 & 5 evidence export as PDF.

**Phase 3 — Depth and scale**
"Sign in with GitHub" repo picker including private repos, commit-level score history and streaks, more technical contracts across stacks, curated outbound practice links per rubric gap, recruiter-facing verified search.

## Assumptions

- Only the student loop ships now. The HOD/TPO dashboard and NAAC export move to Phase 2, as chosen.
- **"Sign in with GitHub" needs a GitHub OAuth app that only you can create (client ID and secret).** Phase 1 ships pasted public repo URL, which needs nothing and demos reliably; GitHub sign-in is wired in as soon as those credentials exist, and is listed under Phase 3 until then.
- Sign-in is Emergent-managed (email + Google). `pratham.letsconnect@gmail.com` is recorded as the admin/HOD account for when Phase 2 lands; it has no extra powers in the student-only MVP.
- All AI runs on the Emergent LLM key, not Groq or your own Gemini free tier. Model choice per reviewer is a build detail, but it is billed to your Emergent balance.
- Code analysis is grounded structurally before any AI sees it, and AI output is confidence-gated — findings below the bar are surfaced as unverified rather than hidden or asserted. This is the core anti-hallucination claim and is treated as non-negotiable.
- Resume PDFs are parsed in memory and discarded; only the extracted claimed-skill list is kept. Nothing scraped from third-party sites; rubrics and the skill graph are original.
- Six fixed technical contracts are authored for common Indian college stacks (Python/FastAPI, Node/Express, Java/Spring Boot surface level). Deep multi-language AST support is out of scope for the MVP.
- Public repos are read through GitHub's public API without a token in Phase 1, which is rate-limited. If a demo-day rate limit is a concern, a personal access token can be added later to raise the ceiling.
- Review targets under ~60 seconds for an average student repo; very large repos are sampled rather than fully parsed.
- Verified Profile pages are public by link, showing only name, university, verified milestones and score — no email or resume contents.
- Scores, benchmark bands and score weights are seeded as editable sample values, calibrated on real repos later (Phase 3), and the product says so plainly rather than implying a validated benchmark.
- Web-only, responsive down to mobile; no native app.
