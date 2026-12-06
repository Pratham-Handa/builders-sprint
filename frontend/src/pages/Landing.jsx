import { Link, Navigate } from "react-router-dom";
import { Show } from "@clerk/react";
import { ArrowRight, GitBranch, ScanSearch, ShieldCheck, MessageSquareQuote } from "lucide-react";
import { Logo, Mono, SectionLabel, PillarBar, Mascot } from "@/components/wt/ui";

const steps = [
  { icon: GitBranch, t: "Build anything", d: "Pick your own idea. A fixed contract of 3 to 5 visible checks measures the engineering, not the topic." },
  { icon: ScanSearch, t: "Code is parsed, then reviewed", d: "Files, routes and models are parsed first. Three AI reviewers only see what the parser found." },
  { icon: MessageSquareQuote, t: "Every finding names a line", d: "File, line, confidence. Below the confidence bar it is labelled unverified, never asserted as fact." },
  { icon: ShieldCheck, t: "Defend it in a viva", d: "Answer questions about your own code. Passing unlocks the verified score. Pasting someone else's repo stops working." },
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

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm text-navy-500 sm:px-6">
        <Logo />
        <span>Resume PDFs are read in memory and discarded. Only your claimed skill list is kept.</span>
      </footer>
    </div>
  );
}
