import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { errMsg } from "@/lib/api";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Check, Minus, X, ShieldCheck, AlertTriangle } from "lucide-react";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel, PillarBar, BenchmarkBar, PILLAR_LABELS, PILLAR_META, scaled } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";

const CK = { pass: [Check, "text-signal"], partial: [Minus, "text-[#8A5A00]"], fail: [X, "text-red-600"] };

export default function Score() {
  const { id } = useParams();
  const { api, reload } = useAppData();
  const nav = useNavigate();
  const [s, setS] = useState(null);
  useEffect(() => { api.get(`/submissions/${id}`).then(setS); }, [api, id]);
  if (!s) return <Shell><p className="text-navy-500">Loading score...</p></Shell>;
  const rerun = async () => {
    try { const r = await api.post("/submissions", { contract_id: s.contract_id || s.contract.id, repo_url: s.repo_url, rerun_of: id }); await reload(); nav(`/app/review/${r.id}`); }
    catch (e) { toast.error(errMsg(e)); }
  };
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

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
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
            {v ? "Verified: viva passed on this repo" : sc.capped ? `Provisional: capped at 60 until you pass the viva (your code alone scored ${sc.uncapped})` : "Provisional: pass the viva to verify"}
          </div>
          <div className="mt-8"><BenchmarkBar total={sc.total} benchmark={sc.benchmark} verified={v} /></div>
          <p className="mt-4 text-xs text-navy-500">Headline is the weighted best across {h.contracts_counted} of 6 contracts. This milestone alone: <Mono>{sc.total}</Mono>. The internship bar is a seeded sample value, not a validated benchmark.</p>
          {sc.hint_penalty > 0 && <p className="mt-2 text-xs text-ink font-medium">Includes a −{sc.hint_penalty} pt penalty for jumping to answers on the hint ladder.</p>}
          {s.owner_matches_profile === false && <p data-testid="owner-mismatch-note" className="mt-2 text-xs font-medium text-ink">This repo is not under your GitHub username. The viva is how it counts as yours.</p>}
          {s.seen_from_other_account && <p className="mt-2 text-xs font-medium text-ink">This repo was also submitted from another account. Verification depends on your viva.</p>}
        </section>

        <aside className="space-y-4">
          <div data-testid="pillar-breakdown" className="space-y-5 rounded-2xl border-2 border-ink bg-white p-6">
            <div>
              <div className="flex items-baseline justify-between"><SectionLabel>Core · verifies you</SectionLabel><Mono data-testid="core-total" className="text-sm font-bold">{sc.core}<span className="text-navy-300">/{sc.core_max}</span></Mono></div>
              <div className="mt-3 space-y-4">
                {["structure", "viva"].map((k) => <PillarBar key={k} id={k} label={PILLAR_LABELS[k]} points={scaled(k, sc.pillars[k])} max={PILLAR_META[k].max} verified={k === "viva" && v} pending={k === "viva" && !s.viva.complete} />)}
              </div>
            </div>
            <div className="border-t-2 border-dashed border-ink/20 pt-4">
              <div className="flex items-baseline justify-between"><SectionLabel>Add-ons · bonus points</SectionLabel><Mono data-testid="bonus-total" className="text-sm font-bold">+{sc.bonus}<span className="text-navy-300">/{sc.bonus_max}</span></Mono></div>
              <div className="mt-3 space-y-4">
                {["hygiene", "production"].map((k) => <PillarBar key={k} id={k} label={PILLAR_LABELS[k]} points={scaled(k, sc.pillars[k])} max={PILLAR_META[k].max} />)}
              </div>
            </div>
          </div>
          {s.rerun && (
            <div data-testid="rerun-card" className="rise rounded-2xl border-2 border-ink bg-signal/15 p-5">
              <SectionLabel>{s.rerun.unchanged ? "No new commits" : "After your fixes"}</SectionLabel>
              {s.rerun.unchanged ? <p data-testid="rerun-unchanged" className="mt-2 font-semibold">No new commits since your last review, so nothing has changed. Push your fixes to GitHub, then re-run.</p> : <>
              <p className="mt-2 flex flex-wrap items-baseline gap-2 font-display text-xl font-bold"><Mono>{s.rerun.prev_total}</Mono><ArrowRight className="h-4 w-4 self-center" /><Mono data-testid="rerun-total">{s.rerun.total}</Mono><Mono data-testid="rerun-delta" className={`rounded-full border-2 border-ink px-2.5 py-0.5 text-sm ${s.rerun.delta >= 0 ? "bg-signal" : "bg-white"}`}>{s.rerun.delta > 0 ? "+" : ""}{s.rerun.delta} pts</Mono></p>
              {s.rerun.resolved.length > 0 && <div className="mt-3"><p className="text-sm font-semibold">Gone since last time ({s.rerun.resolved.length})</p><ul data-testid="rerun-resolved" className="mt-1 space-y-1 text-sm">{s.rerun.resolved.map((x) => <li key={x.title} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-signal-dark" />{x.title}{x.ticked && <span className="text-xs text-navy-500">(you ticked it)</span>}</li>)}</ul></div>}
              {s.rerun.still_open.length > 0 && <div className="mt-3"><p className="text-sm font-semibold">Still there ({s.rerun.still_open.length})</p><ul data-testid="rerun-still" className="mt-1 space-y-1 text-sm">{s.rerun.still_open.map((x) => <li key={x.title} className="flex gap-2"><Minus className="mt-0.5 h-4 w-4 shrink-0" />{x.title}{x.ticked && <span className="text-xs font-semibold text-red-700">(you ticked it, but it is still showing)</span>}</li>)}</ul></div>}
              {s.rerun.new_issues.length > 0 && <div className="mt-3"><p className="text-sm font-semibold">New this time ({s.rerun.new_issues.length})</p><ul data-testid="rerun-new" className="mt-1 space-y-1 text-sm">{s.rerun.new_issues.map((x) => <li key={x.title}>• {x.title}</li>)}</ul></div>}
              </>}
            </div>
          )}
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

      <div className="mt-8 flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-ink/40 p-4">
        <p className="min-w-[14rem] flex-1 text-sm">Fixed something? Push it to GitHub, then re-run. We show exactly which problems went away and how the score moved.</p>
        <button data-testid="rerun-btn" onClick={rerun} className="btn-sun !py-2 text-sm"><RefreshCw className="h-4 w-4" />Re-run this review</button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Link data-testid="open-inspector-btn" to={`/app/inspect/${id}`} className="group card-lift flex items-center justify-between rounded-2xl border-2 border-ink bg-sun p-6">
          <div><p className="font-display text-lg font-semibold">Open the Code-to-Viva Inspector</p><p className="mt-1 text-sm text-ink/70">{s.findings.length} problems explained in plain words, grouped by pillar</p></div>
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
