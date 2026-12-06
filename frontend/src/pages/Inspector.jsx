import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, ChevronDown, MessageSquareQuote, Minus, RefreshCw, X } from "lucide-react";
import Shell from "@/components/wt/Shell";
import { Mascot, Mono, SectionLabel, PILLAR_META, scaled } from "@/components/wt/ui";
import { errMsg } from "@/lib/api";
import { useAppData } from "@/lib/appdata";

const PILLARS = [
  { id: "structure", label: "Code Structure", tag: "Core", blurb: "Can another person read and change your project without getting lost?" },
  { id: "hygiene", label: "API & DB Hygiene", tag: "Add-on", blurb: "Does your app treat user data and the database safely?" },
  { id: "production", label: "Production Readiness", tag: "Add-on", blurb: "Will it keep working once real people use it?" },
];
const SEV = { critical: ["Serious", "bg-red-100 text-red-800 border-red-300"], major: ["Worth fixing", "bg-sun/50 text-ink border-ink/40"], minor: ["Small", "bg-navy-50 text-navy-700 border-navy-200"] };
const CK = { pass: [Check, "text-signal-dark"], partial: [Minus, "text-[#8A5A00]"], fail: [X, "text-red-600"] };
const ckOf = (st) => CK[st] || CK.fail;

const clean = (t) => (t || "").replace(/```[\s\S]*?```/g, " ").replace(/`/g, "").replace(/\s+/g, " ").trim();

function Code({ f }) {
  return (
    <div data-testid="code-pane" className="overflow-hidden rounded-xl border-2 border-ink/20 bg-navy-50">
      <div className="flex items-center justify-between gap-3 border-b-2 border-ink/10 bg-white px-4 py-2">
        <span data-testid="code-file-path" className="truncate font-mono text-xs">{f.file}</span>
        <Mono className="shrink-0 text-xs text-navy-500">line {f.line_start}{f.line_end > f.line_start ? `-${f.line_end}` : ""}</Mono>
      </div>
      <pre className="overflow-x-auto py-2 font-mono text-[13px] leading-6">
        {f.snippet.map((l) => (
          <div key={l.n} className={`flex border-l-4 pr-4 ${l.hl ? "border-sun bg-sun/30" : "border-transparent"}`}>
            <span className="w-11 shrink-0 select-none pr-3 text-right text-navy-300">{l.n}</span>
            <code className={l.hl ? "text-ink" : "text-navy-500"}>{l.text || " "}</code>
          </div>
        ))}
      </pre>
    </div>
  );
}

function Problem({ f, index, total, onPrev, onNext, vivaTo, onFixed }) {
  const [code, setCode] = useState(false);
  useEffect(() => setCode(false), [f.id]);
  const [sev, cls] = SEV[f.severity] || SEV.minor;
  return (
    <article data-testid="problem-panel" className="card-ink bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className={`rounded-full border-2 px-2.5 py-0.5 ${cls}`}>{sev}</span>
        <span data-testid="certainty-chip" className={`rounded-full border-2 px-2.5 py-0.5 ${f.verified ? "border-signal bg-signal/20" : "border-dashed border-ink/40 text-navy-500"}`}>{f.verified ? "We're confident" : "We think so, double-check"}</span>
        <Mono className="text-navy-500">{index + 1} of {total}</Mono>
      </div>
      <h2 data-testid="problem-title" className="mt-3 font-display text-2xl font-extrabold leading-tight sm:text-3xl">{f.title}</h2>
      <label data-testid="fixed-toggle" className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border-2 border-ink bg-white p-3 text-sm font-semibold hover:bg-sun-soft">
        <input data-testid="fixed-checkbox" type="checkbox" className="h-5 w-5 accent-black" checked={!!f.fixed} onChange={(e) => onFixed(f, e.target.checked)} />
        <span>I fixed this one{f.fixed && <span className="font-normal text-navy-500"> (re-run the review to confirm it)</span>}</span>
      </label>
      <section className="mt-5"><SectionLabel>What's wrong</SectionLabel><p data-testid="problem-text" className="mt-1.5 text-[17px] leading-relaxed">{clean(f.problem)}</p></section>
      <section className="mt-5 rounded-xl border-2 border-dashed border-ink/30 bg-sun-soft p-4"><SectionLabel>Why it matters</SectionLabel><p data-testid="problem-why" className="mt-1.5 leading-relaxed">{clean(f.why_it_matters)}</p></section>
      <section className="mt-5">
        <SectionLabel>How to fix it</SectionLabel>
        {f.fix_steps.length > 0 ? (
          <ol data-testid="problem-fix-steps" className="mt-2 space-y-2">
            {f.fix_steps.map((t, i) => <li key={i} className="flex gap-3"><Mono className="grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-ink bg-sun text-xs font-bold">{i + 1}</Mono><span className="leading-relaxed">{t}</span></li>)}
          </ol>
        ) : <p data-testid="problem-fix-steps" className="mt-1.5 leading-relaxed">{clean(f.fix)}</p>}
      </section>
      <button data-testid="show-code-btn" onClick={() => setCode(!code)} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
        {code ? "Hide the code" : "Show me where in the code"}<ChevronDown className={`h-4 w-4 transition-transform ${code ? "rotate-180" : ""}`} />
      </button>
      {code && <div className="mt-3 space-y-2"><Code f={f} />{f.grounding_note && <p className="text-xs text-navy-500">Note: {f.grounding_note}</p>}</div>}
      {f.questions?.length > 0 && (
        <section data-testid="viva-preview" className="mt-6 border-t-2 border-dashed border-ink/20 pt-4">
          <SectionLabel><MessageSquareQuote className="mr-1 inline h-3.5 w-3.5" />Be ready to explain</SectionLabel>
          <ul className="mt-2 space-y-1.5 text-[15px] text-navy-700">{f.questions.map((q, i) => <li key={i} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 bg-ink" />{q}</li>)}</ul>
        </section>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink/10 pt-4">
        <div className="flex gap-2">
          <button data-testid="finding-prev-btn" disabled={index === 0} onClick={onPrev} className="btn-ghost !py-1.5 text-sm disabled:opacity-40">Previous</button>
          <button data-testid="finding-next-btn" disabled={index === total - 1} onClick={onNext} className="btn-ghost !py-1.5 text-sm disabled:opacity-40">Next problem</button>
        </div>
        <Link data-testid="inspector-to-viva-btn" to={vivaTo} className="btn-sun">Go to viva <ArrowRight className="h-4 w-4" /></Link>
      </div>
    </article>
  );
}

function Checks({ checks }) {
  if (!checks.length) return null;
  return (
    <ul data-testid="checks-list" className="space-y-2.5">
      {checks.map((c) => {
        const [I, cls] = ckOf(c.status);
        const h = c.help;
        return (
          <li key={c.id} data-testid={`check-${c.id}`} className="flex gap-3 text-sm">
            <I className={`mt-0.5 h-4 w-4 shrink-0 ${cls}`} />
            <div>
              <p className="font-semibold">{c.text}</p>
              {c.status === "pass" ? <p className="text-navy-500">{h ? h[0] : c.note}</p> : <p className="text-navy-700"><b>Why it matters:</b> {h ? h[1] : c.note} <b className="ml-1">Fix:</b> {h ? h[2] : ""}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function Inspector() {
  const { id } = useParams();
  const { api } = useAppData();
  const [s, setS] = useState(null);
  const [err, setErr] = useState(false);
  const [pillar, setPillar] = useState("structure");
  const [sel, setSel] = useState(0);
  const detail = useRef(null);
  const nav = useNavigate();
  const { reload } = useAppData();
  useEffect(() => { api.get(`/submissions/${id}?plain=1`).then(setS).catch(() => setErr(true)); }, [api, id]);
  useEffect(() => setSel(0), [pillar]);
  const list = useMemo(() => (s ? s.findings.filter((f) => f.reviewer === pillar) : []), [s, pillar]);
  if (err) return <Shell><p data-testid="inspector-error" className="card-ink bg-sun-soft p-5">Could not open this review. <Link className="font-semibold underline" to="/app">Back to Mission</Link></p></Shell>;
  if (!s) return <Shell><div data-testid="inspector-loading" className="mx-auto max-w-md py-10 text-center"><Mascot className="mx-auto h-32 w-32" scanning /><p className="mt-3 font-semibold">Putting the problems into plain words...</p><p className="text-sm text-navy-500">Older reviews take a few seconds the first time.</p></div></Shell>;
  const f = list[sel];
  const P = PILLARS.find((x) => x.id === pillar);
  const pick = (i) => { setSel(i); if (window.innerWidth < 1024) setTimeout(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  const checks = s.checks.filter((c) => c.pillar === pillar);
  const ticked = s.findings.filter((x) => x.fixed).length;
  const setFixed = async (fnd, val) => {
    setS((cur) => ({ ...cur, findings: cur.findings.map((x) => (x.id === fnd.id ? { ...x, fixed: val } : x)) }));
    try { await api.post(`/submissions/${id}/findings/${fnd.id}/fixed`, { fixed: val }); } catch (e) { toast.error(errMsg(e)); setS((cur) => ({ ...cur, findings: cur.findings.map((x) => (x.id === fnd.id ? { ...x, fixed: !val } : x)) })); }
  };
  const rerun = async () => {
    try { const r = await api.post("/submissions", { contract_id: s.contract_id, repo_url: s.repo_url, rerun_of: id }); await reload(); nav(`/app/review/${r.id}`); }
    catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <Shell>
      <Link data-testid="inspector-back-link" to={`/app/score/${id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-500 hover:text-ink"><ArrowLeft className="h-4 w-4" />Back to score <Mono>{s.score.total}</Mono></Link>
      <div className="mt-4 flex items-center gap-4 rise">
        <Mascot className="hidden h-20 w-20 shrink-0 sm:block" />
        <div>
          <h1 className="font-display text-3xl font-black tracking-tight sm:text-4xl">What to fix, and why</h1>
          <p className="mt-1 max-w-2xl text-navy-500">Pick an area. Every problem is explained in plain words first. The code is there only if you want to look.</p>
        </div>
      </div>

      <div data-testid="pillar-tabs" className="mt-6 grid gap-3 sm:grid-cols-3">
        {PILLARS.map((x) => {
          const n = s.findings.filter((q) => q.reviewer === x.id).length;
          const passed = s.checks.filter((c) => c.pillar === x.id && c.status === "pass").length;
          const all = s.checks.filter((c) => c.pillar === x.id).length;
          return (
            <button key={x.id} data-testid={`pillar-tab-${x.id}`} onClick={() => setPillar(x.id)} className={`card-ink card-lift p-4 text-left ${pillar === x.id ? "bg-sun" : "bg-white"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-bold">{x.label}</span>
                <span className={`rounded-full border-2 border-ink px-2 py-0.5 text-[11px] font-bold ${x.tag === "Core" ? "bg-ink text-white" : "bg-white"}`}>{x.tag}</span>
              </div>
              <p className="mt-1 text-sm text-ink/70">{x.blurb}</p>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 text-sm font-semibold"><Mono>{scaled(x.id, s.score.pillars[x.id])}/{PILLAR_META[x.id].max}</Mono><span>{n} {n === 1 ? "problem" : "problems"}</span>{all > 0 && <span className="text-ink/70">{passed}/{all} checks passed</span>}</p>
            </button>
          );
        })}
      </div>
      <p data-testid="pillar-score-note" className="mt-3 text-sm text-navy-500">{P.tag === "Add-on" ? "This is an add-on: it adds points, but your verified status comes from Code Structure and the viva. " : ""}Problems marked "We're confident" lower an area's score. "Double-check" problems are advice and cost nothing.</p>

      {checks.length > 0 && <section className="mt-6 card-ink bg-white p-5"><SectionLabel>Quick checks · {P.label}</SectionLabel><div className="mt-3"><Checks checks={checks} /></div></section>}

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        {list.length === 0 ? (
          <div data-testid="no-problems" className="card-ink flex items-center gap-4 bg-white p-6 lg:col-span-2"><Mascot className="h-16 w-16 shrink-0" /><p><b>No problems found in this area.</b> <span className="text-navy-500">Nothing to fix here. Check the quick checks above, then head to the viva.</span></p></div>
        ) : (
          <>
            <ul data-testid="problem-list" className="space-y-2">
              {list.map((x, i) => (
                <li key={x.id}>
                  <button data-testid={`problem-item-${x.id}`} onClick={() => pick(i)} className={`w-full rounded-xl border-2 border-ink p-3 text-left transition-colors ${i === sel ? "bg-sun" : "bg-white hover:bg-sun-soft"}`}>
                    <span className="flex items-center gap-2 text-[11px] font-bold"><span className={`rounded-full border px-2 py-0.5 ${SEV[x.severity]?.[1]}`}>{SEV[x.severity]?.[0]}</span>{!x.verified && <span className="text-navy-500">double-check</span>}</span>
                    <span className="mt-1 block font-semibold leading-snug">{x.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div ref={detail} className="min-w-0 scroll-mt-20">{f && <Problem f={f} index={sel} total={list.length} onPrev={() => setSel(sel - 1)} onNext={() => setSel(sel + 1)} onFixed={setFixed} vivaTo={`/app/viva/${id}`} />}</div>
          </>
        )}
      </div>
      <section data-testid="fix-checklist" className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl border-2 border-ink bg-sun-soft p-5">
        <Mono className="text-3xl font-bold" data-testid="ticked-count">{ticked}/{s.findings.length}</Mono>
        <p className="min-w-[14rem] flex-1 text-sm"><b>problems you have ticked as fixed.</b> Push your changes to GitHub, then re-run the review. We check the code again and show what really went away.</p>
        <button data-testid="rerun-btn" onClick={rerun} className="btn-sun"><RefreshCw className="h-4 w-4" />Re-run my review</button>
      </section>
      {list.length === 0 && <Link data-testid="inspector-to-viva-btn" to={`/app/viva/${id}`} className="btn-sun mt-5">Go to viva <ArrowRight className="h-4 w-4" /></Link>}
    </Shell>
  );
}
