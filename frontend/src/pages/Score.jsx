import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Check, Minus, X, ShieldCheck, AlertTriangle } from "lucide-react";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel, PillarBar, BenchmarkBar, PILLAR_LABELS } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";

const CK = { pass: [Check, "text-signal"], partial: [Minus, "text-[#8A5A00]"], fail: [X, "text-red-600"] };

export default function Score() {
  const { id } = useParams();
  const { api } = useAppData();
  const [s, setS] = useState(null);
  useEffect(() => { api.get(`/submissions/${id}`).then(setS); }, [api, id]);
  if (!s) return <Shell><p className="text-navy-500">Loading score...</p></Shell>;
  const sc = s.score;
  const h = s.headline;
  const v = sc.verified;
  const unlock = s.next_unlock;
  return (
    <Shell>
      <div className="rise">
        <SectionLabel>Placement readiness · {s.contract.title}</SectionLabel>
        <p className="mt-1 font-mono text-xs text-navy-500">{s.owner}/{s.repo}{s.sha ? ` @ ${s.sha.slice(0, 7)}` : ""}</p>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <section className="rise rounded-2xl border-2 border-ink bg-white p-6 sm:p-8" style={{ animationDelay: "80ms" }}>
          <div className="flex flex-wrap items-end gap-3">
            <Mono data-testid="score-total" className="pop text-7xl font-semibold leading-none tracking-tight sm:text-8xl">{h.total}</Mono>
            <Mono className="pb-2 text-xl text-navy-300">/100</Mono>
            {h.delta !== 0 && (
              <span data-testid="score-delta" className={`pop mb-2 rounded-full border-2 border-ink px-3 py-1 font-mono text-sm font-bold ${h.delta > 0 ? "bg-signal text-ink" : "bg-navy-50 text-navy-500"}`}>
                {h.delta > 0 ? "+" : ""}{h.delta} pts {h.delta > 0 ? "unlocked" : ""}
              </span>
            )}
          </div>
          <div data-testid="score-state" className={`mt-4 inline-flex items-center gap-2 rounded-lg border-2 border-ink px-3 py-1.5 text-sm font-semibold ${v ? "bg-signal text-ink" : "bg-sun text-ink"}`}>
            {v ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {v ? "Verified: viva passed on this repo" : sc.capped ? `Provisional: capped at 60 until you pass the viva (code scored ${sc.code_total})` : "Provisional: pass the viva to verify"}
          </div>
          <div className="mt-8"><BenchmarkBar total={sc.total} benchmark={sc.benchmark} verified={v} /></div>
          <p className="mt-4 text-xs text-navy-500">Headline is the weighted best across {h.contracts_counted} of 6 contracts. This milestone alone: <Mono>{sc.total}</Mono>. The internship bar is a seeded sample value, not a validated benchmark.</p>
          {sc.hint_penalty > 0 && <p className="mt-2 text-xs text-ink font-medium">Includes a −{sc.hint_penalty} pt penalty for jumping to answers on the hint ladder.</p>}
          {s.owner_matches_profile === false && <p data-testid="owner-mismatch-note" className="mt-2 text-xs font-medium text-ink">This repo is not under your GitHub username. The viva is how it counts as yours.</p>}
          {s.seen_from_other_account && <p className="mt-2 text-xs font-medium text-ink">This repo was also submitted from another account. Verification depends on your viva.</p>}
        </section>

        <aside className="space-y-4">
          <div data-testid="pillar-breakdown" className="space-y-4 rounded-2xl border-2 border-ink bg-white p-6">
            <SectionLabel>Four pillars</SectionLabel>
            {Object.keys(PILLAR_LABELS).map((k) => (
              <PillarBar key={k} id={k} label={PILLAR_LABELS[k]} points={sc.pillars[k]} verified={k === "viva" && v} pending={k === "viva" && !s.viva.complete} />
            ))}
          </div>
          {unlock && (
            <div data-testid="next-unlock" className="rounded-xl border border-ink bg-signal/10 p-6">
              <SectionLabel>Next unlock</SectionLabel>
              <p className="mt-2 font-display text-xl font-semibold">{unlock.title}</p>
              <p className="mt-1 text-sm text-navy-500">{unlock.detail}</p>
              <Mono className="mt-2 block text-lg font-bold">+{unlock.points} pts</Mono>
              <Link data-testid="next-unlock-cta" to={`/app/${unlock.action === "viva" ? "viva" : "inspect"}/${id}`} className="btn-sun !bg-ink !text-white !shadow-[3px_3px_0_#fff] mt-4 w-full">{unlock.action === "viva" ? "Start the viva" : "Open in inspector"} <ArrowRight className="h-4 w-4" /></Link>
            </div>
          )}
        </aside>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link data-testid="open-inspector-btn" to={`/app/inspect/${id}`} className="group card-lift flex items-center justify-between rounded-2xl border-2 border-ink bg-obsidian p-6 text-white">
          <div><p className="font-display text-lg font-semibold">Open the Code-to-Viva Inspector</p><p className="mt-1 text-sm text-slate-400">{s.findings.length} findings · <Mono>{s.gate.verified}</Mono> verified · <Mono>{s.gate.unverified}</Mono> unverified</p></div>
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
        </Link>
        <Link data-testid="open-viva-btn" to={`/app/viva/${id}`} className="group card-lift flex items-center justify-between rounded-2xl border-2 border-ink bg-white p-6">
          <div><p className="font-display text-lg font-semibold">{v ? "Viva passed" : "Defend your code in a viva"}</p><p className="mt-1 text-sm text-navy-500">{s.viva.questions.length} questions about the approach behind your code</p></div>
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="rounded-2xl border-2 border-ink bg-white p-6">
          <SectionLabel>Contract checks · from the parser, not the AI</SectionLabel>
          <ul data-testid="check-results" className="mt-4 space-y-3">
            {s.checks.map((c) => {
              const [I, cls] = CK[c.status];
              return (
                <li key={c.id} className="flex items-start gap-3 text-sm">
                  <I className={`mt-0.5 h-4 w-4 shrink-0 ${cls}`} />
                  <div><p>{c.text}</p><p className="font-mono text-xs text-navy-500">{c.note}{c.evidence[0] ? ` · ${c.evidence[0].file}:${c.evidence[0].line}` : ""}</p></div>
                </li>
              );
            })}
          </ul>
        </section>
        <section className="rounded-2xl border-2 border-ink bg-white p-6">
          <SectionLabel>What the parser read</SectionLabel>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3" data-testid="structure-summary">
            {[["Files", s.structure.files], ["Routes", s.structure.routes], ["Models", s.structure.models], ["Functions", s.structure.functions], ["Tests", s.structure.tests], ["Dropped ungrounded", s.gate.dropped_ungrounded]].map(([k, val]) => (
              <div key={k}><dt className="text-xs text-navy-500">{k}</dt><dd><Mono className="text-xl font-semibold">{val}</Mono></dd></div>
            ))}
          </dl>
          {s.structure.sampled && <p className="mt-4 text-xs text-ink font-medium">Large repo: {s.structure.total_files} candidate files, sampled the most structural 300.</p>}
          <p className="mt-4 text-xs text-navy-500">Findings are verified only at confidence 70% or higher and when the cited line matches. Everything else is shown as unverified and costs you nothing.</p>
        </section>
      </div>
    </Shell>
  );
}
