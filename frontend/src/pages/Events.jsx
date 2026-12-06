import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Plus, ShieldCheck, Users } from "lucide-react";
import PublicHeader from "@/components/wt/PublicHeader";
import { SectionLabel } from "@/components/wt/ui";
import { usePublicApi } from "@/lib/api";

export const SkillPills = ({ skills }) => (
  <div className="flex flex-wrap gap-1.5">{skills.map((s) => <span key={s} className="rounded-full border-2 border-ink bg-sun-soft px-2.5 py-0.5 text-xs font-semibold">{s}</span>)}</div>
);

export default function Events() {
  const api = usePublicApi();
  const [list, setList] = useState(null);
  const [mine, setMine] = useState([]);
  useEffect(() => { api.get("/events").then(setList).catch(() => setList([])); }, [api]);
  useEffect(() => { if (api.isSignedIn) api.get("/events/mine").then(setMine).catch(() => {}); }, [api]);
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="rise">
            <SectionLabel>Events</SectionLabel>
            <h1 className="mt-2 font-display text-4xl font-black tracking-tight sm:text-5xl">Meet people who can prove it.</h1>
            <p className="mt-3 max-w-xl text-navy-500">Attendees with a verified skill that matches the event get a badge. Organisers see who will actually bring the skills.</p>
          </div>
          <Link to="/app/events/new" data-testid="add-event-btn" className="btn-sun"><Plus className="h-4 w-4" />Add an event</Link>
        </div>
        <ul data-testid="events-list" className="mt-8 grid gap-5 md:grid-cols-2">
          {(list || []).map((e) => (
            <li key={e.id}>
              <Link data-testid={`event-card-${e.id}`} to={`/events/${e.id}`} className="card-ink card-lift block bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-bold">{e.title}</h2>
                  {e.sample && <span className="shrink-0 rounded-full bg-navy-50 px-2 py-0.5 font-mono text-[11px] text-navy-500">sample</span>}
                </div>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-navy-500">
                  {e.starts_at && <span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" />{e.starts_at}</span>}
                  {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{e.location}</span>}
                </p>
                <div className="mt-3"><SkillPills skills={e.skills} /></div>
                <p className="mt-4 flex items-center gap-4 text-sm font-semibold">
                  <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />{e.attending_count} attending</span>
                  <span className="inline-flex items-center gap-1"><ShieldCheck className="h-4 w-4 text-signal-dark" />{e.verified_attendees.length} verified</span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
        {mine.length > 0 && (
          <section data-testid="my-events" className="mt-10">
            <SectionLabel>Your events</SectionLabel>
            <ul className="mt-3 space-y-2">
              {mine.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-white p-3">
                  <Link data-testid={`my-event-${e.id}`} to={`/events/${e.id}`} className="font-semibold hover:underline">{e.title}</Link>
                  <span className="flex items-center gap-3 text-sm"><span className={`rounded-full border-2 border-ink px-2 py-0.5 text-xs font-bold ${e.status === "published" ? "bg-signal" : "bg-sun"}`}>{e.status === "published" ? "Public" : "Unpublished"}</span><Link to={`/app/events/${e.id}/edit`} className="font-semibold underline underline-offset-4">Edit</Link></span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {list && list.length === 0 && <p className="mt-8 text-navy-500">No events yet. Be the first to add one.</p>}
      </main>
    </div>
  );
}
