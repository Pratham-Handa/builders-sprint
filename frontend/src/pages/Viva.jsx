import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const VERDICT = { solid: "text-signal-dark bg-signal/10", partial: "text-caution bg-caution-soft", weak: "text-red-700 bg-red-50" };

export default function Viva() {
  const { id } = useParams();
  const { api, reload } = useAppData();
  const [s, setS] = useState(null);
  const [cur, setCur] = useState(0);
  const [ans, setAns] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/submissions/${id}`).then((d) => { setS(d); const i = d.viva.questions.findIndex((q) => !q.grade); setCur(i < 0 ? 0 : i); }); }, [api, id]);
  if (!s) return <Shell><p className="text-navy-500">Loading viva...</p></Shell>;
  const qs = s.viva.questions;
  const q = qs[cur];
  const finding = s.findings.find((f) => f.id === q.finding_id);
  const done = s.viva.complete;

  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/submissions/${id}/viva/answer`, { question_id: q.id, answer: ans });
      setS(r); setAns(""); reload();
      if (r.viva.complete) toast[r.viva.passed ? "success" : "info"](r.viva.passed ? "Viva passed. Verified score unlocked." : "Viva complete, below the pass mark.");
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const answered = !!q.grade;

  return (
    <Shell>
      <div className="mx-auto max-w-3xl">
        <SectionLabel>Viva defense</SectionLabel>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">Explain it like you wrote it.</h1>
        <p className="mt-2 text-navy-500">Answer in your own words. We grade understanding of this code, not keywords. Two attempts per question. Pass mark is 60% on average.</p>

        <div data-testid="viva-progress" className="mt-6 flex gap-2">
          {qs.map((x, i) => (
            <button key={x.id} data-testid={`viva-dot-${x.id}`} onClick={() => { setCur(i); setAns(""); }} className={`h-2 flex-1 rounded-full ${i === cur ? "bg-navy" : x.grade ? (x.grade.score >= 0.6 ? "bg-signal" : "bg-caution") : "bg-navy-100"}`} aria-label={`Question ${i + 1}`} />
          ))}
        </div>

        {done && (
          <div data-testid="viva-result" className={`mt-6 rounded-xl border p-6 ${s.viva.passed ? "border-signal/40 bg-signal/5" : "border-caution/40 bg-caution-soft"}`}>
            <p className="flex items-center gap-2 font-display text-xl font-semibold">
              {s.viva.passed ? <><ShieldCheck className="h-5 w-5 text-signal" />Viva passed</> : "Below the pass mark"}
            </p>
            <p className="mt-1 text-sm text-navy-700">Average understanding <Mono className="font-semibold">{Math.round(s.viva.avg * 100)}%</Mono>. {s.viva.passed ? <>Your score is now verified: <Mono className="font-semibold">{s.score.total}/100</Mono>.</> : "Re-answer weaker questions (one retry each) to lift the average."}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link data-testid="viva-to-score-btn" to={`/app/score/${id}`} className="inline-flex items-center gap-2 rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white">See score <ArrowRight className="h-4 w-4" /></Link>
              {s.viva.passed && <Link data-testid="viva-to-profile-btn" to="/app/profile" className="inline-flex items-center gap-2 rounded-md border border-navy px-4 py-2 text-sm font-semibold">Publish verified profile</Link>}
            </div>
          </div>
        )}

        <div className="mt-6 rounded-xl border border-navy-100 p-6">
          <div className="flex items-center justify-between">
            <SectionLabel>Question <Mono>{cur + 1}/{qs.length}</Mono></SectionLabel>
            <Mono className="text-xs text-navy-500">{q.file}:{q.line}</Mono>
          </div>
          <p data-testid="viva-question" className="mt-3 font-display text-xl font-semibold leading-snug">{q.question}</p>
          {finding && (
            <pre className="mt-4 overflow-x-auto rounded-lg bg-obsidian p-3 font-mono text-xs leading-5 text-slate-300">
              {finding.snippet.map((l) => <div key={l.n} className={l.hl ? "bg-sky-400/10 text-white" : "text-slate-500"}><span className="mr-3 inline-block w-8 text-right text-slate-600">{l.n}</span>{l.text}</div>)}
            </pre>
          )}

          {q.grade && (
            <div data-testid="viva-feedback" className="mt-5 rounded-lg border border-navy-100 bg-navy-50 p-4">
              <div className="flex items-center gap-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${VERDICT[q.grade.verdict] || VERDICT.partial}`}>{q.grade.verdict}</span><Mono className="text-sm">{Math.round(q.grade.score * 100)}%</Mono></div>
              <p className="mt-2 text-sm">{q.grade.feedback}</p>
              {q.grade.missing_concept && <p className="mt-1 text-xs text-navy-500">Revisit: {q.grade.missing_concept}</p>}
              <details className="mt-2 text-xs text-navy-500"><summary className="cursor-pointer">Your answer</summary><p className="mt-1 whitespace-pre-wrap">{q.answer}</p></details>
            </div>
          )}

          {(!answered || q.attempts < 2) && !(answered && q.grade.score >= 0.85) && (
            <div className="mt-5">
              <Textarea data-testid="viva-answer-input" rows={5} value={ans} onChange={(e) => setAns(e.target.value)} placeholder={answered ? "Try again with the missing idea in mind..." : "Write what you'd say to the reviewer. Plain words are fine."} />
              <div className="mt-3 flex items-center justify-between">
                <Mono className="text-xs text-navy-500">attempt {Math.min(q.attempts + 1, 2)} of 2</Mono>
                <Button data-testid="viva-submit-btn" onClick={submit} disabled={busy || ans.trim().split(/\s+/).length < 3} className="bg-navy hover:bg-navy-700">
                  {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : answered ? <RotateCcw className="mr-2 h-4 w-4" /> : null}{answered ? "Re-answer" : "Submit answer"}
                </Button>
              </div>
            </div>
          )}
          {answered && cur < qs.length - 1 && (
            <Button data-testid="viva-next-btn" variant="outline" className="mt-4" onClick={() => { setCur(cur + 1); setAns(""); }}>Next question <ArrowRight className="ml-2 h-4 w-4" /></Button>
          )}
        </div>
      </div>
    </Shell>
  );
}
