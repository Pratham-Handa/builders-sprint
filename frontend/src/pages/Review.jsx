import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, Loader2, Circle, XCircle } from "lucide-react";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel, Mascot } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";

const STAGES = [
  ["fetching", "Fetch the repository", "Download a snapshot of the public repo"],
  ["parsing", "Structural parse", "Files, routes, models, functions, tests and config, no AI yet"],
  ["reviewing", "Three reviewers in parallel", "Code structure, API/DB hygiene, production readiness"],
  ["gating", "Confidence gate", "Findings must cite a real file and line. Weak ones are marked unverified"],
  ["scoring", "Score and viva questions", "Four pillars, one number"],
];

export default function Review() {
  const { id } = useParams();
  const { api, reload } = useAppData();
  const nav = useNavigate();
  const [s, setS] = useState(null);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const d = await api.get(`/submissions/${id}`);
        if (stop) return;
        setS(d);
        if (d.status === "done") { await reload(); nav(`/app/score/${id}`, { replace: true }); return; }
        if (d.status === "failed") { await reload(); return; }
      } catch {}
      if (!stop) setTimeout(tick, 2000);
    };
    tick();
    const t = setInterval(() => setSecs((x) => x + 1), 1000);
    return () => { stop = true; clearInterval(t); };
  }, [api, id, nav, reload]);

  const idx = s ? Math.max(0, STAGES.findIndex((x) => x[0] === s.stage)) : 0;
  return (
    <Shell>
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-5">
          <Mascot className="h-28 w-28 shrink-0" scanning={s?.status !== "failed"} />
          <div>
            <SectionLabel>Review in progress</SectionLabel>
            <h1 className="mt-1 break-all font-display text-3xl font-black tracking-tight">{s?.owner}/{s?.repo}</h1>
          </div>
        </div>
        <p className="mt-2 text-navy-500">Usually under a minute. <Mono data-testid="review-elapsed">{secs}s</Mono> elapsed.</p>
        {s?.status === "failed" ? (
          <div data-testid="review-failed" className="mt-8 rounded-xl border border-red-200 bg-red-50 p-6">
            <p className="flex items-center gap-2 font-semibold text-red-700"><XCircle className="h-5 w-5" />Review could not finish</p>
            <p className="mt-2 text-sm text-red-700">{s.error}</p>
            <Link to="/app" data-testid="review-back-btn" className="mt-4 inline-block text-sm font-semibold underline">Back to mission</Link>
          </div>
        ) : (
          <ol data-testid="review-stages" className="mt-8 space-y-1">
            {STAGES.map(([k, t, d], i) => {
              const state = i < idx ? "done" : i === idx ? "active" : "todo";
              return (
                <li key={k} data-testid={`stage-${k}`} data-state={state} className={`flex gap-4 rounded-xl border-2 px-4 py-3 transition-all ${state === "active" ? "border-ink bg-sun" : state === "done" ? "border-ink/20 bg-white" : "border-transparent"}`}>
                  <div className="mt-0.5">{state === "done" ? <Check className="h-5 w-5 rounded-full bg-signal p-0.5 text-ink" /> : state === "active" ? <Loader2 className="h-5 w-5 animate-spin text-navy" /> : <Circle className="h-5 w-5 text-navy-300" />}</div>
                  <div>
                    <p className={`font-medium ${state === "todo" ? "text-navy-300" : ""}`}>{t}</p>
                    <p className="text-sm text-navy-500">{d}</p>
                    {state === "active" && k === "reviewing" && (
                      <div className="mt-2 flex gap-2">{["Structure", "Hygiene", "Production"].map((r, j) => <span key={r} className="pulse-bar rounded border-2 border-ink bg-white px-2 py-0.5 font-mono text-xs" style={{ animationDelay: `${j * 200}ms` }}>{r}</span>)}</div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </Shell>
  );
}
