import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Check, X } from "lucide-react";
import { ShareLesson } from "@/components/wt/ShareLesson";
import Shell from "@/components/wt/Shell";
import Mermaid from "@/components/wt/Mermaid";
import { Mascot, SectionLabel } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const Card = ({ label, children, className = "", ...r }) => (
  <section {...r} className={`card-ink rise p-5 ${className}`}><SectionLabel>{label}</SectionLabel><div className="mt-3">{children}</div></section>
);

export default function Lesson() {
  const { api, reload } = useAppData();
  const nav = useNavigate();
  const [q] = useSearchParams();
  const body = { concept: q.get("concept") || "", interest: q.get("interest") || "Everyday life", depth: q.get("depth") || "quick" };
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [picked, setPicked] = useState(null);
  const [state, setState] = useState("saved");
  useEffect(() => {
    setRes(null); setErr(""); setPicked(null);
    api.post("/learn/lesson", body).then((r) => { setRes(r); setState(r.state); }).catch((e) => setErr(errMsg(e)));
  }, [q.toString()]); // eslint-disable-line
  const mark = async (s, to) => {
    try { await api.post("/learn/progress", { ...body, state: s, correct: picked === null ? null : picked === res.lesson.check.answer_index }); setState(s); if (to) { await reload(); nav(to); } else toast.success("Marked as done."); }
    catch (e) { toast.error(errMsg(e)); }
  };
  if (err) return <Shell><p data-testid="lesson-error" className="card-ink bg-sun-soft p-5">{err}</p><Link to="/app/learn" className="btn-ghost mt-4">Back to Learn</Link></Shell>;
  if (!res) return (
    <Shell><div data-testid="lesson-loading" className="mx-auto max-w-md py-10 text-center"><Mascot className="mx-auto h-40 w-40" scanning />
      <p className="mt-4 font-display text-xl font-bold">Thinking of a good way to explain this...</p><p className="mt-1 text-sm text-navy-500">First time takes a few seconds. Next time it opens instantly.</p></div></Shell>
  );
  const L = res.lesson, c = L.check;
  return (
    <Shell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center gap-4">
          <Mascot className="h-20 w-20 shrink-0" />
          <div>
            <SectionLabel>{res.title} · via {res.interest}{res.cached ? " · saved lesson" : ""}</SectionLabel>
            <h1 data-testid="lesson-title" className="font-display text-3xl font-black tracking-tight">{L.title}</h1>
          </div>
        </div>
        <Card label="In plain words" data-testid="lesson-plain" className="bg-white"><p className="leading-relaxed">{L.plain}</p></Card>
        <Card label={`Think of it like ${res.interest}`} data-testid="lesson-analogy" className="bg-sun-soft">
          <p className="leading-relaxed">{L.analogy_intro}</p>
          <ul className="mt-3 space-y-2" data-testid="lesson-fits">{L.fits.map((f) => <li key={f} className="flex gap-2 text-[15px]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-signal-dark" />{f}</li>)}</ul>
        </Card>
        {L.breaks.length > 0 && (
          <Card label="Where the comparison breaks" data-testid="lesson-breaks" className="border-dashed bg-white">
            <ul className="space-y-2">{L.breaks.map((f) => <li key={f} className="flex gap-2 text-[15px]"><X className="mt-0.5 h-4 w-4 shrink-0" />{f}</li>)}</ul>
          </Card>
        )}
        {L.mermaid && <Card label="Picture it" className="bg-white"><Mermaid chart={L.mermaid} /></Card>}
        <Card label="Quick check" data-testid="lesson-check" className="bg-white">
          <p className="font-semibold">{c.question}</p>
          <div className="mt-3 grid gap-2">
            {c.options.map((o, i) => (
              <button key={o} data-testid={`check-option-${i}`} disabled={picked !== null} onClick={() => setPicked(i)}
                className={`rounded-xl border-2 border-ink p-3 text-left text-[15px] transition-colors ${picked === null ? "hover:bg-sun-soft" : i === c.answer_index ? "bg-signal/40" : i === picked ? "bg-red-100" : "opacity-60"}`}>{o}</button>
            ))}
          </div>
          {picked !== null && <p data-testid="check-result" className="pop mt-3 text-sm"><b>{picked === c.answer_index ? "Right. " : "Not quite. "}</b>{c.why}</p>}
        </Card>
        {state === "done" && res.key && <ShareLesson lessonKey={res.key} title={res.title} interest={res.interest} />}
        <div className="flex flex-wrap items-center gap-3 pb-6">
          {state === "done" ? <span data-testid="lesson-done-badge" className="inline-flex items-center gap-1.5 font-semibold"><Check className="h-4 w-4" />Done</span> :
            <button data-testid="lesson-done-btn" onClick={() => mark("done")} className="btn-sun">Mark as done</button>}
          <button data-testid="lesson-skip-btn" onClick={() => mark("skipped", "/app")} className="btn-ghost">Skip for now, back to my repo</button>
          <Link data-testid="lesson-more-link" to="/app/learn" className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">More lessons <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </Shell>
  );
}
