import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { ShieldCheck, GitCommit, Flame } from "lucide-react";
import { Mascot } from "@/components/wt/ui";
import { Logo, Mono, SectionLabel, PillarBar, PILLAR_LABELS, PILLAR_META, scaled } from "@/components/wt/ui";
import { API } from "@/lib/api";
import { ShareBar } from "@/components/wt/ShareBar";

export default function PublicProfile() {
  const { handle } = useParams();
  const [p, setP] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { axios.get(`${API}/public/${handle}`).then((r) => setP(r.data)).catch(() => setMissing(true)); }, [handle]);
  if (missing) return <div className="grid min-h-screen place-items-center bg-white font-body"><div className="text-center"><Logo /><p data-testid="profile-not-found" className="mt-6 text-navy-500">This profile doesn't exist or isn't published.</p></div></div>;
  if (!p) return <div className="min-h-screen bg-white" />;
  const max = Math.max(...p.history.map((h) => h.total), 100);
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <header className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4"><Logo /><Link to="/sign-up" className="text-sm font-medium text-navy-500 hover:text-navy">Get your own</Link></header>
      <main className="mx-auto max-w-4xl px-4 pb-16">
        {p.sample && <p data-testid="sample-profile-banner" className="mb-4 rounded-xl border-2 border-dashed border-ink bg-sun/30 px-4 py-2 text-sm font-medium">Sample student for demonstration. Sign up to get your own verified profile.</p>}
        <section className="grid-paper rounded-2xl border-2 border-ink bg-white p-6 sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-signal px-3 py-1 text-xs font-bold text-ink"><ShieldCheck className="h-3.5 w-3.5" />Verified by code review and viva</span>
          <h1 data-testid="public-name" className="mt-4 font-display text-5xl font-black tracking-tight sm:text-6xl">{p.name}</h1>
          <p className="mt-2 text-navy-500">{[p.degree, p.university].filter(Boolean).join(" · ")}</p>
          {p.spark && <p className="mt-1 text-sm text-navy-500">Building: <b className="text-navy">{p.spark}</b></p>}
          <div className="mt-8 flex items-end gap-3">
            <Mono data-testid="public-score" className="text-7xl font-semibold leading-none">{p.score}</Mono>
            <Mono className="pb-2 text-xl text-navy-300">/100</Mono>
            <Mono className="pb-2 text-xs text-navy-500">verified · internship bar {p.benchmark}</Mono>
          </div>
        </section>

        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_1.2fr]">
          <section className="space-y-4 rounded-2xl border-2 border-ink bg-white p-6">
            <SectionLabel>Pillars (verified only)</SectionLabel>
            <p data-testid="pub-core-addon" className="flex justify-between text-sm font-semibold"><span>Core <Mono>{(scaled("structure", p.pillars.structure) + scaled("viva", p.pillars.viva)).toFixed(1)}/70</Mono></span><span>Add-ons <Mono>+{(scaled("hygiene", p.pillars.hygiene) + scaled("production", p.pillars.production)).toFixed(1)}/30</Mono></span></p>
            {["structure", "viva", "hygiene", "production"].map((k) => <PillarBar key={k} id={`pub-${k}`} label={`${PILLAR_LABELS[k]}${PILLAR_META[k].tag === "Add-on" ? " (add-on)" : ""}`} points={scaled(k, p.pillars[k])} max={PILLAR_META[k].max} verified />)}
          </section>
          <section className="rounded-2xl border-2 border-ink bg-white p-6">
            <SectionLabel>Verified milestones</SectionLabel>
            <ul data-testid="public-milestones" className="mt-4 space-y-4">
              {p.milestones.map((m) => (
                <li key={m.contract} className="border-b border-navy-100 pb-4 last:border-0">
                  <div className="flex items-baseline justify-between"><p className="font-display font-semibold">{m.contract}</p><Mono className="text-signal-dark">{m.total}</Mono></div>
                  <a href={m.commit_url || m.repo_url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-navy-500 hover:text-navy"><GitCommit className="h-3.5 w-3.5" />{m.repo}{m.commit ? ` @ ${m.commit.slice(0, 7)}` : ""}</a>
                  <p className="mt-1 text-xs text-navy-500">{m.verified_findings} verified findings reviewed</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {p.learning?.lessons_done > 0 && (
          <section data-testid="learning-card" className="mt-8 flex items-center gap-4 rounded-2xl border-2 border-ink bg-sun-soft p-5">
            <Mascot className="h-16 w-16 shrink-0" />
            <div>
              <SectionLabel>Keeps learning</SectionLabel>
              <p className="mt-1 text-lg font-semibold"><Mono data-testid="lessons-done">{p.learning.lessons_done}</Mono> lessons completed{p.learning.streak_days > 0 && <span data-testid="streak-chip" className="ml-3 inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-sm"><Flame className="h-4 w-4" />{p.learning.streak_days}-day streak</span>}</p>
            </div>
          </section>
        )}
        <section className="mt-8 rounded-2xl border-2 border-ink bg-white p-6">
          <SectionLabel>Score history</SectionLabel>
          <div className="mt-4 flex h-28 items-end gap-2" data-testid="score-history">
            {p.history.map((h, i) => <div key={i} title={`${h.contract}: ${h.total}`} className="flex flex-1 flex-col items-center justify-end gap-1"><Mono className="text-xs">{h.total}</Mono><div className="w-full max-w-[44px] rounded-t bg-signal" style={{ height: `${(h.total / max) * 80}px` }} /></div>)}
          </div>
        </section>
        <section className="mt-8 rounded-2xl border-2 border-ink bg-white p-6">
          <SectionLabel>Share this profile</SectionLabel>
          <div className="mt-3 max-w-xl"><ShareBar handle={handle} name={p.name} /></div>
        </section>
        <p className="mt-6 text-xs text-navy-500">{p.note}</p>
      </main>
    </div>
  );
}
