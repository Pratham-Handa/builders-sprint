import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import axios from "axios";
import { Check, X } from "lucide-react";
import PublicHeader from "@/components/wt/PublicHeader";
import Mermaid from "@/components/wt/Mermaid";
import { Mascot, SectionLabel } from "@/components/wt/ui";
import { API } from "@/lib/api";

export default function SharedLesson() {
  const { key } = useParams();
  const [d, setD] = useState(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { axios.get(`${API}/learn/public/${key}`).then((r) => setD(r.data)).catch(() => setMissing(true)); }, [key]);
  if (missing) return <div className="min-h-screen bg-[#FFFEFA]"><PublicHeader /><p data-testid="shared-lesson-missing" className="p-10">This lesson was not found.</p></div>;
  if (!d) return <div className="min-h-screen bg-[#FFFEFA]"><PublicHeader /></div>;
  const L = d.lesson;
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <PublicHeader />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-10 sm:px-6">
        <div className="flex items-center gap-4"><Mascot className="h-20 w-20 shrink-0" /><div><SectionLabel>{d.title} · explained through {d.interest}</SectionLabel><h1 data-testid="shared-lesson-title" className="font-display text-3xl font-black tracking-tight">{L.title}</h1></div></div>
        <section className="card-ink bg-white p-5"><SectionLabel>In plain words</SectionLabel><p className="mt-3 leading-relaxed">{L.plain}</p></section>
        <section className="card-ink bg-sun-soft p-5"><SectionLabel>Think of it like {d.interest}</SectionLabel><p className="mt-3 leading-relaxed">{L.analogy_intro}</p>
          <ul className="mt-3 space-y-2">{L.fits.map((f) => <li key={f} className="flex gap-2 text-[15px]"><Check className="mt-0.5 h-4 w-4 shrink-0" />{f}</li>)}</ul></section>
        {L.breaks.length > 0 && <section className="card-ink border-dashed bg-white p-5"><SectionLabel>Where the comparison breaks</SectionLabel><ul className="mt-3 space-y-2">{L.breaks.map((f) => <li key={f} className="flex gap-2 text-[15px]"><X className="mt-0.5 h-4 w-4 shrink-0" />{f}</li>)}</ul></section>}
        {L.mermaid && <section className="card-ink bg-white p-5"><SectionLabel>Picture it</SectionLabel><div className="mt-3"><Mermaid chart={L.mermaid} /></div></section>}
        <div className="card-ink bg-sun p-6"><p className="font-display text-xl font-bold">Learn it through what you enjoy.</p><p className="mt-1 text-sm">Wingtern teaches concepts with your own interests, then checks your real code.</p>
          <Link data-testid="shared-lesson-cta" to="/sign-up" className="btn-ghost mt-4">Try Wingtern</Link></div>
      </main>
    </div>
  );
}
