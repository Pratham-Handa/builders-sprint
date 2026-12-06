import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ArrowRight, Lightbulb, SkipForward, RotateCcw, MousePointerClick } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import Shell from "@/components/wt/Shell";
import { VivaReplay } from "@/components/wt/VivaReplay";
import { VivaMap } from "@/components/wt/VivaMap";
import { Mono, SectionLabel } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const VERDICT = { solid: "bg-signal", partial: "bg-sun", weak: "bg-white", skipped: "bg-white" };
const pts = (g) => `${Math.round(g.score * 50) / 10}`;

function Feedback({ q }) {
  const g = q.grade;
  return (
    <div data-testid="viva-feedback" className="mt-4 rounded-xl border-2 border-ink bg-[#FFFEFA] p-4">
      <div className="flex items-center gap-3">
        <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-bold uppercase ${VERDICT[g.verdict] || "bg-sun"}`}>{g.verdict}</span>
        <Mono data-testid="viva-question-points" className="text-sm font-semibold">{pts(g)}/5 pts</Mono>
        {q.hinted && <span className="text-xs text-navy-500">hint used, -1.5</span>}
      </div>
      <p className="mt-2 text-sm">{g.feedback}</p>
      {g.missing_concept && g.verdict !== "skipped" && <p className="mt-1 text-xs text-navy-500">Add next time: {g.missing_concept}</p>}
    </div>
  );
}

export default function Viva() {
  const { id } = useParams();
  const { api, reload } = useAppData();
  const [s, setS] = useState(null);
  const [cur, setCur] = useState(0);
  const [sel, setSel] = useState(null);
  const [ans, setAns] = useState("");
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(null);
  const [sure, setSure] = useState(false);
  const qcard = useRef(null);

  const open = (d) => { const i = d.viva.questions.findIndex((q) => q.status === "open"); setCur(i < 0 ? 0 : i); };
  useEffect(() => { api.get(`/submissions/${id}/viva`).then((d) => { setS(d); open(d); }).catch((e) => toast.error(errMsg(e))); }, [api, id]);

  if (!s) return <Shell><p className="text-navy-500">Building your code map...</p></Shell>;
  const v = s.viva;
  if (!v.map) {
    return (
      <Shell><div className="mx-auto max-w-xl"><h1 className="font-display text-3xl font-black">Viva defense</h1>
        <p className="mt-3 text-navy-500">This viva was completed in the earlier format. Your result stands.</p>
        <Link to={`/app/score/${id}`} className="btn-sun mt-5 inline-flex">See score <ArrowRight className="h-4 w-4" /></Link></div></Shell>
    );
  }
  const qs = v.questions;
  const q = qs[cur];
  const isOpen = q.status === "open";
  const canRetry = q.kind === "why" && q.status === "answered" && q.attempts < 2 && q.grade.score < 0.85;
  const total = Math.round(qs.reduce((a, x) => a + (x.grade ? x.grade.score * 5 : 0), 0) * 10) / 10;

  const act = async (body, quiet) => {
    setBusy(true);
    try {
      const prevWrong = (q.wrong || []).length;
      const r = await api.post(`/submissions/${id}/viva/act`, { question_id: q.id, ...body });
      const nq = r.viva.questions[cur];
      setS(r); reload();
      if (body.action === "answer" && q.kind === "block" && nq.status === "open" && (nq.wrong || []).length > prevWrong) {
        setShake(body.block_id); setTimeout(() => setShake(null), 450);
        toast.info("Not that block. One more try, worth less.");
      }
      if (nq.status !== "open") { setSure(false); setSel(null); if (nq.kind === "why") setAns(""); }
      if (r.viva.complete && !v.complete) toast[r.viva.passed ? "success" : "info"](r.viva.passed ? "Viva passed. Verified score unlocked." : "Viva complete, below the pass mark.");
      if (!quiet) qcard.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const retake = async () => {
    setBusy(true);
    try { const r = await api.post(`/submissions/${id}/viva/reset`); setS(r); setCur(0); setSel(null); setAns(""); reload(); toast.success("Fresh attempt. Good luck."); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const goto = (i) => { setCur(i); setSel(null); setAns(""); setSure(false); };

  const targets = {};
  qs.forEach((x, i) => { const b = x.focus_block; if (b && targets[b] == null) targets[b] = i + 1; });
  const tileState = (bid) => ({
    selected: sel === bid,
    cleared: qs.some((x) => x.status === "answered" && x.grade.score > 0 && x.focus_block === bid),
    eliminated: isOpen && q.kind === "block" && ((q.eliminated || []).includes(bid) || (q.wrong || []).includes(bid)),
    wrong: shake === bid,
    target: targets[bid],
  });
  const detail = v.map.find((b) => b.id === sel);
  const canPick = isOpen && q.kind === "block";

  return (
    <Shell>
      <div className="mx-auto max-w-6xl">
        <SectionLabel>Viva defense</SectionLabel>
        <h1 className="mt-2 font-display text-4xl font-black tracking-tight">Clear the wall: show you know why it's built this way.</h1>
        <p className="mt-2 max-w-3xl text-navy-500">No line-by-line quiz. Read the map of your project, tap the right block, and explain a few choices. Each question is worth 5 pts. A hint costs 1.5, a skip costs the full 5. You need 15 of 25 to verify.</p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div data-testid="viva-progress" className="flex flex-1 gap-2">
            {qs.map((x, i) => (
              <button key={x.id} data-testid={`viva-dot-${x.id}`} onClick={() => goto(i)} aria-label={`Question ${i + 1}`}
                className={`flex h-9 min-w-[3rem] flex-1 items-center justify-center rounded-lg border-2 border-ink font-mono text-xs font-bold transition-colors ${i === cur ? "bg-sun" : x.grade ? (x.grade.score >= 0.6 ? "bg-signal" : "bg-white text-ink/60") : "bg-white"}`}>
                {x.grade ? `${pts(x.grade)}` : `Q${i + 1}`}
              </button>
            ))}
          </div>
          <Mono data-testid="viva-total" className="rounded-lg border-2 border-ink bg-white px-3 py-1.5 text-sm font-bold">{total}/25</Mono>
        </div>

        {v.complete && (
          <div data-testid="viva-result" className={`mt-6 rounded-2xl border-2 border-ink p-5 ${v.passed ? "bg-signal/15" : "bg-sun/30"}`}>
            <p className="flex items-center gap-2 font-display text-xl font-bold">{v.passed ? <><ShieldCheck className="h-5 w-5" />Viva passed</> : "Below the 15 point pass mark"}</p>
            <p className="mt-1 text-sm">You scored <Mono className="font-semibold">{total}/25</Mono>. {v.passed ? <>Your score is now verified: <Mono className="font-semibold">{s.score.total}/100</Mono>.</> : <>Read the feedback, then retake with what you learned.{" "}<span className="text-navy-500">Retakes left: {2 - (v.resets || 0)}.</span></>}</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link data-testid="viva-to-score-btn" to={`/app/score/${id}`} className="btn-sun">See score <ArrowRight className="h-4 w-4" /></Link>
              {v.passed && <Link data-testid="viva-to-profile-btn" to="/app/profile" className="btn-ghost">Publish verified profile</Link>}
              {!v.passed && (v.resets || 0) < 2 && <button data-testid="viva-retake-btn" onClick={retake} disabled={busy} className="btn-ghost"><RotateCcw className="h-4 w-4" />Retake viva</button>}
            </div>
          </div>
        )}

        {v.complete && <VivaReplay viva={v} />}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <section className="order-2 min-w-0 lg:order-1">
            <div className="flex items-center justify-between"><SectionLabel>Your project map</SectionLabel><Mono className="text-xs text-navy-500">follow the arrows: request in, data out</Mono></div>
            <div className="mt-3 rounded-2xl border-2 border-ink bg-white p-5 pb-6">
              <VivaMap blocks={v.map} state={tileState} onPick={(bid) => setSel(bid)} />
            </div>
            <div data-testid="block-detail" className="mt-4 min-h-[88px] rounded-2xl border-2 border-ink bg-[#FFFEFA] p-4">
              {detail ? (
                <>
                  <p className="font-display text-lg font-bold">{detail.label}</p>
                  <p className="mt-1 text-sm">{detail.role}</p>
                  <p className="mt-2 text-sm text-navy-500">{detail.summary}</p>
                  {detail.file && <Mono className="mt-2 block break-all text-xs text-navy-500">{detail.file}{detail.line ? `:${detail.line}` : ""}</Mono>}
                </>
              ) : <p className="flex items-center gap-2 text-sm text-navy-500"><MousePointerClick className="h-4 w-4" />Tap any block to see what it is and where it lives in your repo.</p>}
            </div>
          </section>

          <section ref={qcard} className="order-1 min-w-0 lg:order-2">
            <div className="rounded-2xl border-2 border-ink bg-white p-5 lg:sticky lg:top-20">
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>Question <Mono>{cur + 1}/{qs.length}</Mono></SectionLabel>
                <span className="rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-[11px] font-bold uppercase">{q.kind === "block" ? "Tap a block" : "Explain your choice"}</span>
              </div>
              <p data-testid="viva-question" className="mt-3 font-display text-xl font-bold leading-snug">{q.question}</p>
              {q.file && <Mono className="mt-1 block break-all text-xs text-navy-500">{q.file}{q.line ? `:${q.line}` : ""}</Mono>}
              {q.hinted && <p data-testid="viva-hint-text" className="mt-3 rounded-lg border-2 border-dashed border-ink bg-sun/25 p-3 text-sm">{q.hint}</p>}

              {isOpen && q.kind === "block" && (
                <div className="mt-4">
                  <p className="text-sm text-navy-500">{sel ? <>Your pick: <b className="text-ink">{detail?.label}</b></> : "Tap a block on the map, then lock it in."}</p>
                  {(q.wrong || []).length > 0 && <p className="mt-1 text-xs text-navy-500">Second try is worth 3 pts instead of 5.</p>}
                  <Button data-testid="viva-lock-btn" className="mt-3 w-full border-2 border-ink" disabled={busy || !sel || !canPick} onClick={() => act({ action: "answer", block_id: sel })}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Lock in this block
                  </Button>
                </div>
              )}

              {(isOpen || canRetry) && q.kind === "why" && (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-500">Tap a starting point, then make it yours</p>
                  <div className="mt-2 flex flex-col gap-2" data-testid="viva-chips">
                    {q.options.map((o, i) => (
                      <button key={i} type="button" data-testid={`viva-chip-${i}`} onClick={() => setAns(o)} className={`rounded-lg border-2 border-ink px-3 py-2 text-left text-sm transition-colors hover:bg-sun/30 ${ans === o ? "bg-sun/40" : "bg-white"}`}>{o}</button>
                    ))}
                  </div>
                  <Textarea data-testid="viva-answer-input" className="mt-3 border-2 border-ink" rows={4} value={ans} onChange={(e) => setAns(e.target.value)} placeholder="Or write it in your own words. Plain words, Hinglish, all fine." />
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <Mono className="text-xs text-navy-500">attempt {Math.min(q.attempts + 1, 2)} of 2</Mono>
                    <Button data-testid="viva-submit-btn" className="border-2 border-ink" onClick={() => act({ action: "answer", answer: ans })} disabled={busy || ans.trim().split(/\s+/).length < 4}>
                      {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{q.status === "answered" ? "Re-answer" : "Submit answer"}
                    </Button>
                  </div>
                </div>
              )}

              {q.grade && <Feedback q={q} />}

              {isOpen && (
                <div className="mt-4 grid grid-cols-2 gap-2 border-t-2 border-dashed border-ink/20 pt-4">
                  <button data-testid="viva-hint-btn" disabled={busy || q.hinted} onClick={() => act({ action: "hint" }, true)} className="btn-ghost !px-3 !py-2 text-sm disabled:opacity-40">
                    <Lightbulb className="h-4 w-4" />{q.hinted ? "Hint used" : "Hint (-1.5)"}
                  </button>
                  {!sure ? (
                    <button data-testid="viva-skip-btn" disabled={busy} onClick={() => setSure(true)} className="btn-ghost !px-3 !py-2 text-sm"><SkipForward className="h-4 w-4" />Skip (-5)</button>
                  ) : (
                    <button data-testid="viva-skip-confirm-btn" disabled={busy} onClick={() => act({ action: "skip" }, true)} className="btn-ghost !border-ink !bg-ink !px-3 !py-2 text-sm !text-white">Yes, skip: 0 pts</button>
                  )}
                </div>
              )}
              {!isOpen && cur < qs.length - 1 && (
                <Button data-testid="viva-next-btn" variant="outline" className="mt-4 w-full border-2 border-ink" onClick={() => { const n = qs.findIndex((x, i) => i > cur && x.status === "open"); goto(n < 0 ? cur + 1 : n); }}>
                  Next question <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              )}
            </div>
          </section>
        </div>
      </div>
    </Shell>
  );
}
