import { Link, Navigate } from "react-router-dom";
import { Show } from "@clerk/react";
import { ArrowRight, GitBranch, ScanSearch, ShieldCheck, MessageSquareQuote, GraduationCap, CalendarCheck, Check, X as XIcon, Rocket } from "lucide-react";
import { Logo, Mono, SectionLabel, PillarBar, Mascot } from "@/components/wt/ui";

const steps = [
  { icon: GitBranch, t: "Build anything", d: "Pick your own idea. A fixed contract of 3 to 5 visible checks measures the engineering, not the topic." },
  { icon: ScanSearch, t: "Code is parsed, then reviewed", d: "Files, routes and models are parsed first. Three AI reviewers only see what the parser found." },
  { icon: MessageSquareQuote, t: "Every finding names a line", d: "File, line, confidence. Below the confidence bar it is labelled unverified, never asserted as fact." },
  { icon: ShieldCheck, t: "Defend it in a viva", d: "Answer questions about your own code. Passing unlocks the verified score. Pasting someone else's repo stops working." },
];

const compare = [
  ["Reads your real repo and names file and line", true, "Only what you paste into the chat"],
  ["Labels weak findings UNVERIFIED instead of guessing", true, "Sounds sure either way"],
  ["Makes you defend the code, so the score means understanding", true, "Anyone can paste an answer"],
  ["Remembers your gaps and turns them into your next lesson", true, "Starts fresh in every chat"],
  ["Gives a link a recruiter or organiser can check", true, "A chat log nobody can verify"],
];

const ground = [
  ["Placement season is opaque.", "Most students do not know how far they are from the bar until rejections arrive. Wingtern shows the number early, with the evidence."],
  ["Resumes all look the same.", "Every resume says Python and React. A verified line of code, defended in a viva, is the part that stands out."],
  ["Good mentors are rare.", "Not every college has seniors who review code. The mascot reviews it and explains the gap in plain words."],
  ["Textbook examples do not stick.", "Concepts are explained through cricket, Bollywood, local trains or whatever you enjoy, and we tell you where the comparison fails."],
];

const limits = [
  "Scores use seeded sample weights. The internship bar of 60 is not a validated benchmark yet.",
  "Python, JavaScript/TypeScript and Java only. Other stacks get a lighter read.",
  "Public repos only in this version. Large repos are sampled, not fully parsed.",
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <Show when="signed-in"><Navigate to="/app" replace /></Show>

      <section className="grid-paper border-b-2 border-ink bg-sun">
        <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo onSun />
          <div className="flex items-center gap-2">
            <Link to="/events" data-testid="landing-nav-events" className="hidden rounded-lg px-3 py-2 text-sm font-semibold hover:bg-ink/10 sm:block">Events</Link>
            <Link to="/sign-in" data-testid="landing-signin-link" className="rounded-lg px-3 py-2 text-sm font-semibold hover:bg-ink/10">Sign in</Link>
            <Link to="/sign-up" data-testid="landing-header-cta" className="btn-ghost !py-2 text-sm">Get started</Link>
          </div>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pb-24">
          <div className="rise">
            <span className="inline-block rounded-full border-2 border-ink bg-white px-3 py-1 font-mono text-xs font-semibold uppercase tracking-[0.12em]">Placement readiness engine</span>
            <h1 className="mt-5 font-display text-5xl font-black leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Your resume claims more than your GitHub proves.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/80">
              Build what you want. Wingtern reads the real code, scores it against a fixed contract, and makes you defend it in a short viva. One honest number, tied to file and line.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to="/sign-up" data-testid="landing-hero-cta" className="btn-sun group !bg-ink !text-white !shadow-[4px_4px_0_#fff] hover:!shadow-[6px_6px_0_#fff]">
                Get my honest score <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link to="/sign-in" className="btn-ghost">I already have an account</Link>
              <Link to="/p/demo-student" data-testid="landing-sample-profile-link" className="text-sm font-semibold underline decoration-2 underline-offset-4">See a verified sample profile</Link>
              <Link to="/sign-up" data-testid="landing-judge-link" className="text-sm font-semibold underline decoration-2 underline-offset-4">Judge mode: 30-second tour</Link>
            </div>
            <p className="mt-5 text-sm font-medium text-ink/70">For CS, IT, BCA and MCA students preparing for SDE-1 internships and placements.</p>
          </div>

          <div className="relative rise" style={{ animationDelay: "120ms" }}>
            <Mascot className="absolute -top-2 left-1/2 z-20 h-32 w-32 -translate-x-1/2 sm:h-36 sm:w-36" scanning />
            <div data-testid="landing-sample-card" className="card-ink relative mt-32 bg-white sm:mt-40 p-6 shadow-[8px_8px_0_#121212]">
              <div className="flex items-center justify-between">
                <SectionLabel>Sample output</SectionLabel>
                <span className="rounded-full bg-navy-50 px-2 py-0.5 font-mono text-[11px] text-navy-500">not a real student</span>
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <Mono className="pop text-7xl font-semibold leading-none">62</Mono>
                <Mono className="pb-1 text-lg text-navy-300">/100</Mono>
                <span className="pop mb-1 rounded-full border-2 border-ink bg-signal px-2.5 py-0.5 font-mono text-sm font-semibold text-ink" style={{ animationDelay: "250ms" }}>+16 pts unlocked</span>
              </div>
              <div className="mt-6 space-y-3">
                <PillarBar id="s1" label="Code Structure" points={19} />
                <PillarBar id="s2" label="API & DB Hygiene" points={14} />
                <PillarBar id="s3" label="Production Readiness" points={17} />
                <PillarBar id="s4" label="Viva Defense" points={12} verified />
              </div>
              <div className="mt-6 rounded-xl bg-obsidian p-4 font-mono text-xs leading-6 text-slate-300">
                <p className="text-slate-400">api/routes/users.py:37</p>
                <p className="border-l-2 border-sun bg-sun/10 pl-2"><span className="text-slate-500">37 </span>limit: int = Query(<span className="text-sun">1_000_000</span>)</p>
                <p className="mt-2 text-slate-200">UNVERIFIED 55% · no upper bound on page size</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionLabel>How a score is earned</SectionLabel>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Nothing here is a badge. Everything is evidence.</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.t} className="card-ink card-lift rise p-6" style={{ animationDelay: `${i * 80}ms` }}>
              <div className="flex items-center justify-between">
                <span className="grid h-10 w-10 place-items-center rounded-lg border-2 border-ink bg-sun"><s.icon className="h-5 w-5" /></span>
                <Mono className="text-sm font-semibold text-navy-300">0{i + 1}</Mono>
              </div>
              <h3 className="mt-5 font-display text-xl font-bold">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-navy-500">{s.d}</p>
            </div>
          ))}
        </div>
      </section>


      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <SectionLabel>Learn without leaving your progress</SectionLabel>
            <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight">A mascot that teaches, then gets out of the way.</h2>
            <p className="mt-4 text-lg leading-relaxed text-navy-500">The mascot asks what you want to do first: learn a concept or scan your repo. Lessons use your own interests as analogies, say where the analogy fits and where it breaks, and come with a diagram and a quick check. Skip any lesson and it waits in your saved list. Repeat lessons open instantly.</p>
            <ul className="mt-5 space-y-2 text-[15px]">
              {["Explained through cricket, Bollywood, trains, gaming or your own interest", "Honest about where the comparison stops working", "Suggested from your Reality Check and viva gaps"].map((t) => <li key={t} className="flex gap-2"><GraduationCap className="mt-0.5 h-5 w-5 shrink-0" />{t}</li>)}
            </ul>
          </div>
          <div className="card-ink bg-sun-soft p-6 shadow-[6px_6px_0_#121212]" data-testid="landing-lesson-preview">
            <SectionLabel>Authentication vs authorization, via cricket</SectionLabel>
            <p className="mt-3 text-[15px]">The gate checks your ticket and ID: that is <b>authentication</b>. The steward checks whether your pass allows the dressing room: that is <b>authorization</b>.</p>
            <p className="mt-3 flex gap-2 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0" />Two separate checks, both needed.</p>
            <p className="mt-2 flex gap-2 text-sm"><XIcon className="mt-0.5 h-4 w-4 shrink-0" />Breaks: a stadium checks you once. A web app re-checks on every request.</p>
          </div>
        </div>
      </section>

      <section className="border-y-2 border-ink bg-sun/40">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <SectionLabel>Events</SectionLabel>
            <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight">Organisers add an event. Verified students show up on it.</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink/80">Paste an event link, drop the poster or fill a short form. Wingtern fills in the details, you edit them, and the page lists attendees whose verified code matches the skills the event needs.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link to="/events" data-testid="landing-events-link" className="btn-ghost"><CalendarCheck className="h-4 w-4" />Browse events</Link>
            <Link to="/opportunities" data-testid="landing-opps-link" className="btn-ghost">Internships, jobs and hackathons</Link></div>
          </div>
          <div className="card-ink bg-white p-5">
            {["Link, poster image or form", "You review and edit before publishing", "Verified attendees get a badge with matching skills"].map((t, i) => <p key={t} className="flex items-center gap-3 border-b border-dashed border-ink/20 py-3 last:border-0"><Mono className="grid h-7 w-7 place-items-center rounded-md border-2 border-ink bg-sun text-sm font-bold">{i + 1}</Mono>{t}</p>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" data-testid="landing-compare">
        <SectionLabel>Why not just ChatGPT, Claude or Gemini?</SectionLabel>
        <h2 className="mt-3 max-w-3xl font-display text-4xl font-extrabold tracking-tight">Use them to learn. Use Wingtern to prove what you learned.</h2>
        <p className="mt-3 max-w-2xl text-navy-500">General assistants are excellent tutors. They cannot vouch for you, because nobody can check a chat. Wingtern is built for the part after learning.</p>
        <div className="mt-8 overflow-x-auto rounded-2xl border-2 border-ink bg-white">
          <table className="w-full min-w-[560px] text-left text-[15px]">
            <thead><tr className="border-b-2 border-ink bg-sun"><th className="p-4 font-display">What you need</th><th className="p-4 font-display">Wingtern</th><th className="p-4 font-display">A general AI chat</th></tr></thead>
            <tbody>{compare.map(([a, , c]) => <tr key={a} className="border-b border-ink/15 last:border-0"><td className="p-4 font-medium">{a}</td><td className="p-4"><Check className="h-5 w-5 rounded-full bg-signal p-0.5" aria-label="Yes" /></td><td className="p-4 text-navy-500">{c}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="border-y-2 border-ink bg-navy-50">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <SectionLabel>Why it matters on the ground</SectionLabel>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-extrabold tracking-tight">Built for students who do not have a placement cell to lean on.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {ground.map(([t, d]) => <div key={t} className="card-ink bg-white p-5"><p className="font-display text-lg font-bold">{t}</p><p className="mt-1 text-[15px] text-navy-500">{d}</p></div>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" data-testid="landing-emergent">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <SectionLabel>How it was built</SectionLabel>
            <h2 className="mt-3 font-display text-4xl font-extrabold tracking-tight">Built in conversation with Emergent.</h2>
          </div>
          <ul className="space-y-3 text-[15px]">
            {["Described in plain language, shipped as a working React, FastAPI and MongoDB app.", "Sign-in is Emergent-managed: Google and email, no auth code to maintain.", "AI reviewers, viva grading, lessons and poster reading run on one managed AI key.", "Every change is previewed live, then published with one click."].map((t) => <li key={t} className="flex gap-3 rounded-xl border-2 border-ink bg-white p-4"><Rocket className="mt-0.5 h-5 w-5 shrink-0" />{t}</li>)}
          </ul>
        </div>
      </section>

      <section className="border-y-2 border-ink bg-navy-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionLabel>Limits, stated up front</SectionLabel>
            <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight">What Wingtern will not pretend.</h2>
          </div>
          <ul className="space-y-3">
            {limits.map((l) => (
              <li key={l} className="flex gap-3 rounded-xl border-2 border-ink bg-white p-4 text-[15px]"><span className="mt-2 h-2 w-2 shrink-0 bg-sun ring-2 ring-ink" />{l}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t-2 border-ink bg-sun">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-4 py-12 sm:px-6">
          <h2 className="max-w-xl font-display text-3xl font-black tracking-tight">Find out where you stand. Takes about a minute.</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/sign-up" data-testid="landing-final-cta" className="btn-sun !bg-ink !text-white !shadow-[4px_4px_0_#fff]">Get started <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/p/demo-student" className="btn-ghost">See the judge sample</Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-navy-500 sm:px-6">
        <Logo />
        <span>Resume PDFs are read in memory and discarded. Only your claimed skill list is kept.</span>
      </footer>
    </div>
  );
}
