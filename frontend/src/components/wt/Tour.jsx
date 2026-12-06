import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Compass, X } from "lucide-react";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const STEPS = [
  { path: (s) => `/app/score/${s}`, title: "The score", text: "One honest number out of 100, split into four pillars. Unverified work is capped at 60 until the viva is passed. This sample student passed, so it is verified." },
  { path: (s) => `/app/inspect/${s}`, title: "The inspector", text: "Every finding cites a real file and line, with a confidence level. Low confidence stays unverified. Hints are free in order; skipping to the fix costs points." },
  { path: (s) => `/app/viva/${s}`, title: "The viva", text: "A map of the project as colour blocks. Students tap the right block and explain why they chose their approach. The replay below shows every question and what to study." },
  { path: () => "/app/profile", title: "Profile and share card", text: "Publish a verified page by link, then share an image card to LinkedIn or WhatsApp. Only verified work ever appears." },
];

export function TourStart({ className = "" }) {
  const { api, reload } = useAppData();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const r = await api.post("/demo/load"); await reload(); nav(`/app/score/${r.id}?tour=1&sid=${r.id}`); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return <button data-testid="tour-start-btn" type="button" onClick={go} disabled={busy} className={className}><Compass className="h-4 w-4" />30-second tour</button>;
}

export function Tour() {
  const [sp] = useSearchParams();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const n = parseInt(sp.get("tour") || "0", 10);
  const sid = sp.get("sid");
  if (!n || !sid || n > STEPS.length) return null;
  const st = STEPS[n - 1];
  const last = n === STEPS.length;
  const next = () => (last ? nav("/p/demo-student") : nav(`${STEPS[n].path(sid)}?tour=${n + 1}&sid=${sid}`));
  return (
    <div data-testid="tour-card" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-2xl border-2 border-ink bg-sun p-4 shadow-[5px_5px_0_#121212] sm:bottom-6">
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-xs font-bold uppercase tracking-widest">Tour {n}/{STEPS.length}</p>
        <button data-testid="tour-exit-btn" aria-label="Exit tour" onClick={() => nav(pathname)} className="rounded-md p-0.5 hover:bg-ink/10"><X className="h-4 w-4" /></button>
      </div>
      <p className="mt-1 font-display text-xl font-extrabold">{st.title}</p>
      <p className="mt-1 text-sm leading-relaxed">{st.text}</p>
      <button data-testid="tour-next-btn" onClick={next} className="btn-sun !bg-ink !text-white !shadow-[3px_3px_0_#fff] mt-3 !py-2 text-sm">{last ? "See the public profile" : "Next"}<ArrowRight className="h-4 w-4" /></button>
    </div>
  );
}
