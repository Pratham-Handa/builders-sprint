import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BookMarked, CheckCircle2, Flame, Sparkles } from "lucide-react";
import Shell from "@/components/wt/Shell";
import { Mascot, Mono, SectionLabel } from "@/components/wt/ui";
import { Input } from "@/components/ui/input";
import { useAppData } from "@/lib/appdata";

const lessonUrl = (concept, interest, depth) => `/app/learn/lesson?${new URLSearchParams({ concept, interest, depth })}`;

export default function Learn() {
  const { api, data } = useAppData();
  const nav = useNavigate();
  const [home, setHome] = useState(null);
  const [interest, setInterest] = useState(data.profile.learn?.interests?.[0] || "");
  const [depth, setDepth] = useState(data.profile.learn?.intent === "understand" ? "deep" : "quick");
  const [custom, setCustom] = useState("");
  const [topic, setTopic] = useState("");
  useEffect(() => { api.get("/learn/home").then((h) => { setHome(h); setInterest((i) => i || h.learn?.interests?.[0] || h.interests[0]); }); }, [api]);
  if (!home) return <Shell><p className="font-mono text-sm text-navy-500">loading...</p></Shell>;
  const mine = [...new Set([...(home.learn?.interests || []), ...home.interests])];
  const go = (c) => nav(lessonUrl(c, interest || "Everyday life", depth));
  const open = home.progress.filter((p) => p.state !== "done");
  const done = home.progress.filter((p) => p.state === "done");
  return (
    <Shell>
      <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
        <Mascot className="hidden h-28 w-28 sm:block" />
        <div className="rise">
          <SectionLabel>Learn</SectionLabel>
          <h1 data-testid="learn-title" className="mt-2 font-display text-4xl font-black tracking-tight">What would you like to understand?</h1>
          <p className="mt-2 max-w-xl text-navy-500">Pick a concept and something you enjoy. I will explain it through that, and tell you where the comparison stops being true. No pressure: skip any time and your spot is saved.</p>
        </div>
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <section className="card-ink bg-white p-5">
            <SectionLabel>1. Explain it through</SectionLabel>
            <div className="mt-3 flex flex-wrap gap-2" data-testid="interest-chips">
              {mine.map((i) => (
                <button key={i} data-testid={`interest-${i.toLowerCase().replace(/\W+/g, "-")}`} onClick={() => setInterest(i)} className={`rounded-full border-2 border-ink px-3 py-1 text-sm font-semibold transition-colors ${interest === i ? "bg-sun" : "bg-white hover:bg-sun-soft"}`}>{i}</button>
              ))}
            </div>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) { setInterest(custom.trim()); setCustom(""); } }}>
              <Input data-testid="interest-custom-input" maxLength={40} className="h-10 border-2 border-ink" placeholder="Or type your own: chess, cooking, Formula 1..." value={custom} onChange={(e) => setCustom(e.target.value)} />
              <button type="submit" className="btn-ghost !py-1.5 text-sm">Use</button>
            </form>
            {interest && !mine.includes(interest) && <p className="mt-2 text-sm">Using: <b>{interest}</b></p>}
            <div className="mt-4 inline-flex rounded-xl border-2 border-ink bg-navy-50 p-1" data-testid="depth-toggle">
              {[["quick", "Quick"], ["deep", "Go deeper"]].map(([k, l]) => (
                <button key={k} data-testid={`depth-${k}`} onClick={() => setDepth(k)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${depth === k ? "bg-sun" : "text-navy-500"}`}>{l}</button>
              ))}
            </div>
          </section>

          {home.suggested.length > 0 && (
            <section>
              <SectionLabel>2. Suggested from your own results</SectionLabel>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2" data-testid="suggested-concepts">
                {home.suggested.map((s) => (
                  <li key={s.concept}><button data-testid={`suggest-${s.concept.toLowerCase().replace(/\W+/g, "-")}`} onClick={() => go(s.concept)} className="card-ink card-lift w-full bg-sun-soft p-4 text-left">
                    <p className="font-display text-lg font-bold">{s.title}</p><p className="mt-1 text-xs text-navy-500">{s.reason}</p></button></li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <SectionLabel>{home.suggested.length ? "3. Or pick any building block" : "2. Pick a building block"}</SectionLabel>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2" data-testid="concept-grid">
              {home.concepts.map((c) => (
                <li key={c.id}><button data-testid={`concept-${c.id}`} onClick={() => go(c.id)} className="card-ink card-lift w-full bg-white p-4 text-left">
                  <p className="font-semibold">{c.title}</p><p className="mt-1 text-sm text-navy-500">{c.blurb}</p></button></li>
              ))}
            </ul>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (topic.trim().length > 1) go(topic.trim()); }}>
              <Input data-testid="topic-input" maxLength={80} className="h-10 border-2 border-ink" placeholder="Something else: Docker, REST vs GraphQL, recursion..." value={topic} onChange={(e) => setTopic(e.target.value)} />
              <button data-testid="topic-go-btn" type="submit" className="btn-sun !py-1.5 text-sm">Teach me <Sparkles className="h-4 w-4" /></button>
            </form>
          </section>
        </div>

        <aside className="space-y-5">
          <section data-testid="saved-lessons" className="card-ink bg-white p-5">
            <SectionLabel>Saved lessons</SectionLabel>
            {home.progress.length === 0 ? <p className="mt-3 text-sm text-navy-500">Nothing yet. Skip a lesson and it waits here.</p> : (
              <ul className="mt-3 space-y-2">
                {[...open, ...done].map((p) => (
                  <li key={p.key}>
                    <Link data-testid={`saved-${p.key}`} to={lessonUrl(p.concept, p.interest, p.depth)} className="flex items-center justify-between gap-2 rounded-lg border-2 border-ink/20 p-2.5 text-sm hover:border-ink">
                      <span className="min-w-0"><b className="block truncate">{p.title}</b><span className="text-xs text-navy-500">via {p.interest}</span></span>
                      {p.state === "done" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-signal-dark" /> : <span className="shrink-0 rounded-full bg-sun px-2 py-0.5 text-xs font-semibold">{p.state === "skipped" ? "Pick up" : "Saved"}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Link data-testid="learn-back-to-build" to="/app" className="btn-ghost w-full">Back to my repo <ArrowRight className="h-4 w-4" /></Link>
          <p className="flex items-center gap-2 text-xs text-navy-500"><BookMarked className="h-4 w-4 shrink-0" />Repeat lessons open instantly. <Mono>{done.length}</Mono> finished.</p>
          {home.stats?.streak_days > 0 && <p data-testid="learn-streak" className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-3 py-1 text-sm font-bold"><Flame className="h-4 w-4" />{home.stats.streak_days}-day streak</p>}
        </aside>
      </div>
    </Shell>
  );
}
