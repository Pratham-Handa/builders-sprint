# Wingtern: Demo Summary (Dec 2026)

## 1. The problem on the ground
Most Indian CS/IT/BCA/MCA/B.Tech students in tier-2/3 colleges have resumes that claim more than their code proves. Recruiters can't check, TPOs can't check, and the student doesn't know which gaps matter. Generic AI chat helps them write code or polish resumes, but nobody tells them, honestly, "this is what your GitHub actually proves, and can you defend it?"

Wingtern is a **placement readiness engine**: it reads real repositories, scores them against fixed contracts, makes the student defend their approach in a short viva, and only then gives them a verified, shareable score.

## 2. What is live in the demo today
| Area | What the student sees | How it works |
|---|---|---|
| Sign-in | Email or Google sign-in | Emergent-managed Clerk auth |
| Onboarding | Consent (DPDP), resume PDF or manual skills, GitHub username | PDF read in memory and discarded; AI pulls the skills out |
| Reality Check | Cards: Proven / Needs proof / Can't check | GitHub languages + parsed repo code compared with resume claims |
| Mission | Paste or pick any repo; build anything | GitHub archive zip (no API limit), repo picker via GitHub API with server token (5000 calls/hour) |
| Review | 3 AI reviewers in parallel (structure, security, practice) | Every finding must quote a real file and line; unverifiable findings are dropped (≥70% confidence gate) |
| Score | One /100 across 4 pillars, capped at 60 until the viva is passed | Deterministic contract checks + grounded findings |
| Inspector | Each finding with the exact code, plus a hint ladder | Jumping straight to the fix costs 2 points |
| Viva | 5 questions on the project's building blocks, shown as a connected block map | 3 "tap the block" + 2 "why this choice" with starter sentences; hints −1.5, skip −5, pass 15/25, 2 retakes |
| Viva Replay | Per-question points, revealed answers, "Study these next" | Shown after every attempt |
| Verified Profile | `/p/:handle` public page, LinkedIn draft | Publish only allowed after a verified milestone |
| Share Card | 1200×630 image for LinkedIn and WhatsApp | Rendered on the server, link preview tags |
| Judge Mode | 30-second guided tour over a sample student (84.2 verified) | Seeded at startup; coach card walks score → inspector → viva → profile |

## 3. Stack
- Frontend: React, Tailwind, shadcn/ui. Brand: ink #121212 + sun yellow #F9CF17, Source Serif 4 / Plus Jakarta Sans / JetBrains Mono, Wingtern mascot.
- Backend: FastAPI (Python), MongoDB.
- AI: Claude (Haiku class) through the Emergent universal LLM key, for reviewers, resume extraction, viva grading and LinkedIn drafts.
- GitHub: public archive download + REST API with a server-side token.

## 4. How Emergent helps us
- **Built end-to-end on Emergent**: frontend, backend, database and deployment from one workspace, so a student team can ship a real product, not a mock-up.
- **One universal AI key**: Claude, GPT and Gemini without separate accounts, billing or key handling.
- **Managed sign-in**: Clerk email + Google login with no auth code to maintain.
- **Secure secrets**: the GitHub token is stored safely and never sent to the browser.
- **One-click publishing** when we go live for students and colleges.

## 5. Why this matters for students
- Honest feedback tied to their own code, not generic advice.
- The viva checks understanding, so a score can't be faked by copy-paste or AI-generated code.
- A verified, shareable proof a recruiter can trust in 10 seconds.
- Free-form: students build what they care about; Wingtern measures it against SDE-1 expectations.

## 6. Why not just use ChatGPT, Claude or Gemini?
| A general chatbot | Wingtern |
|---|---|
| You paste snippets; it sees what you choose | Reads the whole repository itself |
| Can invent issues or praise | Every finding is tied to a real file and line, unverified ones are dropped |
| No fixed standard; answers change with the prompt | Fixed contracts and rubric, same repo → same score |
| Will happily write the code for you | Hint ladder first; skipping to the answer costs points |
| Nothing to show a recruiter | Verified score, viva proof, public profile and share card |
| Can't tell if you understand your own code | Viva on your own architecture before verification |
| Forgets your progress | Tracks score history, next unlock and what to study |

## 7. Next changes (agreed in chat)
1. **Wingtern Lens, delivered by the mascot**: not a chatbot and not a separate "Lens" screen. The mascot explains a concept through the student's interest (e.g. cricket), says where the analogy fits and where it breaks, and shows a Mermaid diagram. Lessons are cached per concept + interest, so repeats cost nothing.
2. **Onboarding intent**: "Learn new concepts", "Learn and understand concepts deeply", or "Build something that makes me stand out". After the choice, the mascot greets them and asks "What would you like to do first?"
3. **Skip and return**: students can skip learning and go straight to the repo scan, then come back to any lesson later from the mascot or from Review/Viva gaps.
4. **Events import**: organisers add an event by link, poster image or form; the event page shows attendees with verified Wingtern skills that match the event's topics.
5. **New landing page**: explains the journey, the Emergent build, ground-level impact, and the "why not a chatbot" comparison above.

## 8. Still blocked
- GitHub Connect (private repos + auto-review on push) is waiting on a GitHub OAuth App client ID and secret.
