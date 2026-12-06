import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Briefcase, CalendarClock, Check, GraduationCap, MapPin, Rocket, Trophy, Wallet } from "lucide-react";
import PublicHeader from "@/components/wt/PublicHeader";
import { Mono, SectionLabel } from "@/components/wt/ui";
import { usePublicApi } from "@/lib/api";

const TYPE = {
  internship: ["Internship", GraduationCap],
  job: ["Job", Briefcase],
  hackathon: ["Hackathon", Rocket],
  scholarship: ["Scholarship", Trophy],
};

function Card({ o }) {
  const [label, Icon] = TYPE[o.type];
  return (
    <li data-testid={`opp-card-${o.id}`} className="card-ink bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-2.5 py-0.5 text-xs font-bold"><Icon className="h-3.5 w-3.5" />{label}</span>
        <span className="rounded-full bg-navy-50 px-2 py-0.5 font-mono text-[11px] text-navy-500">sample</span>
      </div>
      <h2 className="mt-3 font-display text-xl font-bold leading-snug">{o.title}</h2>
      <p className="text-sm font-semibold text-navy-500">{o.company}</p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-navy-500">
        <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{o.location}</span>
        <span className="inline-flex items-center gap-1"><Wallet className="h-4 w-4" />{o.pay}</span>
        <span className="inline-flex items-center gap-1"><CalendarClock className="h-4 w-4" />Apply by {o.deadline}</span>
      </p>
      <p className="mt-3 text-[15px] leading-relaxed">{o.about}</p>
      <div className="mt-3 flex flex-wrap gap-1.5" data-testid={`opp-skills-${o.id}`}>
        {o.skills.map((s) => {
          const has = o.matched.includes(s);
          return <span key={s} className={`inline-flex items-center gap-1 rounded-full border-2 px-2.5 py-0.5 text-xs font-semibold ${has ? "border-ink bg-signal/40" : "border-dashed border-ink/40 text-navy-500"}`}>{has && <Check className="h-3 w-3" />}{s}</span>;
        })}
      </div>
      {o.signed_in && o.verified && (
        <p data-testid={`opp-match-${o.id}`} className="mt-3 text-sm font-semibold">
          {o.matched.length === o.skills.length ? "You have every skill verified." : `${o.matched.length} of ${o.skills.length} skills verified.`}
          {o.missing.length > 0 && <Link to={`/app/learn/lesson?${new URLSearchParams({ concept: o.missing[0], interest: "Everyday life", depth: "quick" })}`} className="ml-2 font-normal underline underline-offset-4">Learn {o.missing[0]}</Link>}
        </p>
      )}
      {o.signed_in && !o.verified && <p className="mt-3 text-sm text-navy-500">Pass a viva to see which of these skills you can prove.</p>}
      <button disabled data-testid={`opp-apply-${o.id}`} className="btn-ghost mt-4 cursor-not-allowed !py-2 text-sm opacity-60">Apply (demo listing)</button>
    </li>
  );
}

export default function Opportunities() {
  const api = usePublicApi();
  const [data, setData] = useState(null);
  const [type, setType] = useState("all");
  useEffect(() => { api.get("/opportunities").then(setData).catch(() => setData({ types: [], items: [] })); }, [api]);
  const items = (data?.items || []).filter((o) => type === "all" || o.type === type);
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rise">
          <SectionLabel>Opportunities</SectionLabel>
          <h1 className="mt-2 font-display text-4xl font-black tracking-tight sm:text-5xl">Roles that ask for what you can prove.</h1>
          <p className="mt-3 max-w-2xl text-navy-500">Internships, jobs, hackathons and scholarships, with each skill ticked when your verified code backs it up. These are <b>sample listings</b> for the demo.</p>
        </div>
        <div data-testid="opp-filters" className="mt-6 flex flex-wrap gap-2">
          {["all", ...(data?.types || [])].map((t) => (
            <button key={t} data-testid={`opp-filter-${t}`} onClick={() => setType(t)} className={`rounded-full border-2 border-ink px-3.5 py-1 text-sm font-semibold ${type === t ? "bg-sun" : "bg-white hover:bg-sun-soft"}`}>{t === "all" ? "All" : TYPE[t][0]}</button>
          ))}
          <Mono data-testid="opp-count" className="ml-auto self-center text-sm text-navy-500">{items.length} {items.length === 1 ? "listing" : "listings"}</Mono>
        </div>
        <ul data-testid="opp-list" className="mt-6 grid gap-5 md:grid-cols-2">{items.map((o) => <Card key={o.id} o={o} />)}</ul>
      </main>
    </div>
  );
}
