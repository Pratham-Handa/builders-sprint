import { Link, Navigate } from "react-router-dom";
import { Show } from "@clerk/react";
import { ArrowRight, GitBranch, ScanSearch, ShieldCheck, MessageSquareQuote } from "lucide-react";
import { Logo, Mono, SectionLabel, PillarBar } from "@/components/wt/ui";

const steps = [
  { icon: GitBranch, t: "Ship against a contract", d: "A fixed spec with 3 to 5 visible checks. No hidden rubric, no moving goalposts." },
  { icon: ScanSearch, t: "Code is parsed, then reviewed", d: "Files, routes and models are parsed structurally first. Three AI reviewers only see what the parser found." },
  { icon: MessageSquareQuote, t: "Every finding names a line", d: "File, line, confidence. Anything below the confidence bar is labelled unverified, never asserted as fact." },
  { icon: ShieldCheck, t: "Defend it in a viva", d: "Answer questions about your own code. Passing unlocks the verified score. Pasting someone else's repo stops working here." },
];

const limits = [
  "Scores use seeded sample weights. The internship bar of 60 is not a validated benchmark yet.",
  "Python, JavaScript/TypeScript and Java only. Other stacks get a lighter read.",
  "Public repos only in this version. Large repos are sampled, not fully parsed.",
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white font-body text-navy">
      <Show when="signed-in"><Navigate to="/app" replace /></Show>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2">
          <Link to="/sign-in" data-testid="landing-signin-link" className="rounded-md px-3 py-2 text-sm font-medium text-navy-500 hover:text-navy">Sign in</Link>
          <Link to="/sign-up" data-testid="landing-header-cta" className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700">Get started</Link>
        </div>
      </header>

      <section className="grid-paper border-y border-navy-100">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div className="rise">
            <SectionLabel>Placement readiness engine</SectionLabel>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Your resume claims more than your GitHub proves.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-navy-500 sm:text-lg">
              Wingtern reads your real code, scores it against a fixed contract, and makes you defend it in a short viva.
              You get one honest number, tied to file and line, that you can explain in an interview.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/sign-up" data-testid="landing-hero-cta" className="group inline-flex items-center gap-2 rounded-md bg-navy px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-navy-700">
                Get my honest score <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link to="/sign-in" className="rounded-md border border-navy-100 bg-white px-6 py-3 text-sm font-semibold text-navy transition-colors hover:border-navy-300">I already have an account</Link>
            </div>
            <p className="mt-5 text-sm text-navy-500">For CS, IT, BCA and MCA students preparing for SDE-1 internships and placements.</p>
          </div>

          <div className="rise relative" style={{ animationDelay: "120ms" }}>
            <div data-testid="landing-sample-card" className="rounded-xl border border-navy-100 bg-white p-6 shadow-[0_20px_50px_-24px_rgba(10,37,64,0.35)]">
              <div className="flex items-center justify-between">
                <SectionLabel>Sample output</SectionLabel>
                <span className="rounded-full bg-navy-50 px-2 py-0.5 font-mono text-[11px] text-navy-500">not a real student</span>
              </div>
              <div className="mt-4 flex items-end gap-3">
                <Mono className="text-6xl font-semibold leading-none">62</Mono>
                <Mono className="pb-1 text-lg text-navy-300">/100</Mono>
                <span className="mb-1 rounded-full bg-signal/10 px-2.5 py-0.5 font-mono text-sm font-medium text-signal-dark">+16 pts unlocked</span>
              </div>
              <div className="mt-6 space-y-3">
                <PillarBar id="s1" label="Code Structure" points={19} />
                <PillarBar id="s2" label="API & DB Hygiene" points={14} />
                <PillarBar id="s3" label="Production Readiness" points={17} />
                <PillarBar id="s4" label="Viva Defense" points={12} verified />
              </div>
              <div className="mt-6 rounded-lg bg-obsidian p-4 font-mono text-xs leading-6 text-slate-300">
                <p className="text-slate-500">api/routes/users.py:37</p>
                <p><span className="text-slate-500">37 </span>limit: int = Query(<span className="text-amber-300">1_000_000</span>)</p>
                <p className="mt-2 text-amber-300">UNVERIFIED 55% · no upper bound on page size</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-24">
        <SectionLabel>How a score is earned</SectionLabel>
        <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold tracking-tight sm:text-4xl">Nothing here is a badge. Everything is evidence.</h2>
        <div className="mt-10 grid gap-px overflow-hidden rounded-xl border border-navy-100 bg-navy-100 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.t} className="bg-white p-6">
              <div className="flex items-center justify-between">
                <s.icon className="h-5 w-5 text-navy" />
                <Mono className="text-xs text-navy-300">0{i + 1}</Mono>
              </div>
              <h3 className="mt-5 font-display text-lg font-semibold">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-navy-500">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-navy-100 bg-navy-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionLabel>Limits, stated up front</SectionLabel>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">What Wingtern will not pretend.</h2>
          </div>
          <ul className="space-y-3">
            {limits.map((l) => (
              <li key={l} className="flex gap-3 rounded-lg border border-navy-100 bg-white p-4 text-sm text-navy-700"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-navy" />{l}</li>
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
