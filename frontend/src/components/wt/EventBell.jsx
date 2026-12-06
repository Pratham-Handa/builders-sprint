import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CalendarDays } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAppData } from "@/lib/appdata";

export const when = (d) => (d === null || d === undefined ? "date to be confirmed" : d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`);

export default function EventBell() {
  const { api } = useAppData();
  const [d, setD] = useState({ unread: 0, items: [], has_verified: false });
  const load = useCallback(() => api.get("/events/for-me").then(setD).catch(() => {}), [api]);
  useEffect(() => { load(); }, [load]);
  const onOpen = (open) => { if (open && d.unread) api.post("/events/for-me/read").then(() => setD((x) => ({ ...x, unread: 0 }))).catch(() => {}); };
  return (
    <Popover onOpenChange={onOpen}>
      <PopoverTrigger asChild>
        <button data-testid="event-bell" aria-label="Event reminders" className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-ink bg-white hover:bg-sun-soft">
          <Bell className="h-4 w-4" />
          {d.unread > 0 && <span data-testid="event-bell-count" className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-sun px-1 text-[11px] font-bold">{d.unread}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 border-2 border-ink p-0" data-testid="event-bell-panel">
        <p className="border-b-2 border-ink/10 px-4 py-3 font-display font-bold">Events for you</p>
        {!d.has_verified ? <p data-testid="bell-empty-unverified" className="px-4 py-4 text-sm text-navy-500">Pass a viva and we will tell you about events that match your verified skills.</p>
          : d.items.length === 0 ? <p data-testid="bell-empty" className="px-4 py-4 text-sm text-navy-500">No upcoming events match your verified skills right now.</p> : (
            <ul className="max-h-80 divide-y divide-ink/10 overflow-y-auto">
              {d.items.map((i) => (
                <li key={i.id}><Link data-testid={`bell-item-${i.id}`} to={`/events/${i.id}`} className="block px-4 py-3 hover:bg-sun-soft">
                  <p className="text-sm font-semibold">{i.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-navy-500"><CalendarDays className="h-3.5 w-3.5" />{when(i.days_until)}</p>
                  <p className="mt-1 text-xs">Matches your <b>{i.matched_skills.join(", ")}</b></p>
                </Link></li>
              ))}
            </ul>
          )}
        <Link to="/events" className="block border-t-2 border-ink/10 px-4 py-2.5 text-sm font-semibold underline underline-offset-4">All events</Link>
      </PopoverContent>
    </Popover>
  );
}
