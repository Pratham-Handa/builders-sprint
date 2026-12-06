import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { CalendarDays, ExternalLink, EyeOff, MapPin, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import PublicHeader from "@/components/wt/PublicHeader";
import { Mono, SectionLabel } from "@/components/wt/ui";
import { SkillPills } from "@/pages/Events";
import { errMsg, useApi, usePublicApi } from "@/lib/api";

export default function EventDetail() {
  const { id } = useParams();
  const pub = usePublicApi();
  const authed = useApi();
  const nav = useNavigate();
  const [e, setE] = useState(null);
  const [missing, setMissing] = useState(false);
  const load = useCallback(() => pub.get(`/events/${id}`).then(setE).catch(() => setMissing(true)), [pub, id]);
  useEffect(() => { load(); }, [load]);
  const attend = async () => {
    if (!pub.isSignedIn) return nav("/sign-in");
    try { await authed.post(`/events/${id}/attend`); await load(); } catch (err) { toast.error(errMsg(err)); }
  };
  const toggle = async () => {
    try { await authed.post(`/events/${id}/status`, { published: e.status !== "published" }); await load(); toast.success(e.status === "published" ? "Event unpublished. Only you can see it." : "Event is public again."); } catch (err) { toast.error(errMsg(err)); }
  };
  const del = async () => {
    try { await authed.del(`/events/${id}`); nav("/events"); } catch (err) { toast.error(errMsg(err)); }
  };
  if (missing) return <div className="p-10"><PublicHeader /><p data-testid="event-missing" className="mt-8">Event not found. <Link className="underline" to="/events">Back to events</Link></p></div>;
  if (!e) return <div className="min-h-screen"><PublicHeader /></div>;
  const others = e.attending_count - e.verified_attendees.length;
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Link to="/events" className="text-sm font-semibold underline underline-offset-4">All events</Link>
        <div className="rise mt-4 card-ink bg-white p-6">
          {e.status !== "published" && <p data-testid="draft-banner" className="mb-3 flex items-center gap-2 rounded-lg border-2 border-dashed border-ink bg-sun/40 px-3 py-1.5 text-sm font-semibold"><EyeOff className="h-4 w-4" />Unpublished. Only you can see this page.</p>}
          {e.sample && <span className="mb-2 inline-block rounded-full bg-navy-50 px-2 py-0.5 font-mono text-[11px] text-navy-500">sample event</span>}
          <h1 data-testid="event-title" className="font-display text-3xl font-black tracking-tight sm:text-4xl">{e.title}</h1>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-navy-500">
            {e.starts_at && <span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" />{e.starts_at}</span>}
            {e.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{e.location}</span>}
            <span>By {e.organizer}</span>
          </p>
          {e.description && <p className="mt-4 leading-relaxed">{e.description}</p>}
          <div className="mt-4"><SectionLabel>Skills this event is about</SectionLabel><div className="mt-2"><SkillPills skills={e.skills} /></div></div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {e.status === "published" && <button data-testid="attend-btn" onClick={attend} className={e.i_am_attending ? "btn-ghost" : "btn-sun"}>{e.i_am_attending ? "You are attending (tap to undo)" : "I'm attending"}</button>}
            {e.url && <a href={e.url} target="_blank" rel="noreferrer noopener" className="btn-ghost text-sm" data-testid="event-external-link">Event page <ExternalLink className="h-4 w-4" /></a>}
            {e.mine && <Link data-testid="edit-event-btn" to={`/app/events/${id}/edit`} className="btn-ghost !py-2 text-sm"><Pencil className="h-4 w-4" />Edit</Link>}
            {e.mine && <button data-testid="toggle-publish-btn" onClick={toggle} className="btn-ghost !py-2 text-sm">{e.status === "published" ? "Unpublish" : "Publish again"}</button>}
            {e.mine && <button data-testid="delete-event-btn" onClick={del} className="inline-flex items-center gap-1 text-sm font-semibold text-navy-500 hover:text-ink"><Trash2 className="h-4 w-4" />Delete</button>}
          </div>
        </div>
        <section data-testid="verified-attendees" className="mt-6 card-ink bg-sun-soft p-6">
          <SectionLabel>Verified attendees</SectionLabel>
          <p className="mt-1 text-sm text-navy-500">Public profile, a passed viva, and code evidence for a skill this event needs.</p>
          {e.verified_attendees.length === 0 ? <p className="mt-4 text-sm">No verified attendees yet.</p> : (
            <ul className="mt-4 space-y-3">
              {e.verified_attendees.map((a) => (
                <li key={a.handle}>
                  <Link data-testid={`verified-${a.handle}`} to={`/p/${a.handle}`} className="card-lift flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-white p-3">
                    <span><b className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-signal-dark" />{a.name}</b><span className="text-xs text-navy-500">{a.university}</span></span>
                    <SkillPills skills={a.matched_skills} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-navy-500"><Mono>{e.attending_count}</Mono> attending in total{others > 0 ? `, ${others} without a matching verified skill yet` : ""}.</p>
        </section>
      </main>
    </div>
  );
}
