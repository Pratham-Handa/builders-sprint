import { useState } from "react";
import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { FileUp, Link2, Loader2, PenLine, X } from "lucide-react";
import Shell from "@/components/wt/Shell";
import { SectionLabel } from "@/components/wt/ui";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const EMPTY = { title: "", description: "", starts_at: "", location: "", url: "", skills: [], source: "form" };
const TABS = [["link", "Link", Link2], ["image", "Poster", FileUp], ["form", "Form", PenLine]];

export default function EventNew() {
  const { api } = useAppData();
  const nav = useNavigate();
  const { id: editId } = useParams();
  const [tab, setTab] = useState("link");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(null);
  const [skill, setSkill] = useState("");
  useEffect(() => {
    if (!editId) return;
    api.get(`/events/${editId}`).then((e) => { if (!e.mine) return nav("/events"); setDraft({ title: e.title, description: e.description || "", starts_at: e.starts_at || "", location: e.location || "", url: e.url || "", skills: e.skills, source: e.source }); }).catch(() => nav("/events"));
  }, [editId]); // eslint-disable-line
  const d = draft || EMPTY;
  const set = (k, v) => setDraft({ ...d, [k]: v });
  const addSkill = () => { const v = skill.trim(); if (v && !d.skills.includes(v) && d.skills.length < 8) set("skills", [...d.skills, v]); setSkill(""); };
  const run = async (fn) => {
    setBusy(true);
    try { const r = await fn(); setDraft(r); if (r.is_listing) toast.warning("This looks like a list of many events. Open one event and paste that link instead."); else toast.success("Read it. Check the details below, then publish."); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const fromLink = () => run(() => api.post("/events/import/link", { url: link.trim() }));
  const fromImage = (f) => {
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    run(() => api.post("/events/import/image", fd, { headers: { "Content-Type": "multipart/form-data" } }));
  };
  const publish = async () => {
    setBusy(true);
    try { const pending = skill.trim(); const skills = pending && !d.skills.includes(pending) ? [...d.skills, pending] : d.skills; const r = editId ? await api.put(`/events/${editId}`, { ...d, skills }) : await api.post("/events", { ...d, skills }); nav(`/events/${r.id}`); }
    catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };
  return (
    <Shell>
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rise"><SectionLabel>Organisers</SectionLabel><h1 className="mt-2 font-display text-4xl font-black tracking-tight">{editId ? "Edit your event" : "Add an event"}</h1>
          <p className="mt-2 text-navy-500">Paste a link or drop the poster and we fill in the form. You edit everything before it goes public. Posters are read once and not stored.</p></div>
        {!editId && <div className="grid grid-cols-3 gap-2 rounded-xl border-2 border-ink bg-navy-50 p-1">
          {TABS.map(([k, l, I]) => <button key={k} data-testid={`event-tab-${k}`} onClick={() => setTab(k)} className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold ${tab === k ? "bg-sun" : "text-navy-500"}`}><I className="h-4 w-4" /><span className="text-xs sm:text-sm">{l}</span></button>)}
        </div>}
        {!editId && tab === "link" && (
          <div className="flex gap-2"><Input data-testid="event-link-input" className="h-11 border-2 border-ink" placeholder="https://lu.ma/your-event" value={link} onChange={(e) => setLink(e.target.value)} />
            <button data-testid="event-link-read-btn" disabled={busy || link.trim().length < 8} onClick={fromLink} className="btn-sun shrink-0 whitespace-nowrap disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}Read it</button></div>
        )}
        {!editId && tab === "image" && (
          <label data-testid="event-image-dropzone" className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink bg-white p-8 text-center hover:bg-sun-soft">
            {busy ? <Loader2 className="h-7 w-7 animate-spin" /> : <FileUp className="h-7 w-7" />}<span className="font-semibold">{busy ? "Reading the poster..." : "Choose a poster image (PNG, JPG, WEBP, max 5 MB)"}</span>
            <input data-testid="event-image-input" type="file" accept="image/*" className="hidden" onChange={(e) => fromImage(e.target.files?.[0])} />
          </label>
        )}
        <div className="card-ink space-y-4 bg-white p-5" data-testid="event-form">
          <div><label className="text-sm font-semibold">Title</label><Input data-testid="event-title-input" className="mt-1.5 h-11 border-2 border-ink" value={d.title} onChange={(e) => set("title", e.target.value)} /></div>
          <div><label className="text-sm font-semibold">About</label><Textarea data-testid="event-desc-input" rows={3} className="mt-1.5 border-2 border-ink" maxLength={800} value={d.description} onChange={(e) => set("description", e.target.value)} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="text-sm font-semibold">When</label><Input data-testid="event-when-input" className="mt-1.5 h-11 border-2 border-ink" placeholder="2026-12-20 17:00 IST" value={d.starts_at} onChange={(e) => set("starts_at", e.target.value)} /></div>
            <div><label className="text-sm font-semibold">Where</label><Input data-testid="event-where-input" className="mt-1.5 h-11 border-2 border-ink" placeholder="Online or venue" value={d.location} onChange={(e) => set("location", e.target.value)} /></div>
          </div>
          <div><label className="text-sm font-semibold">Event link (optional)</label><Input data-testid="event-url-input" className="mt-1.5 h-11 border-2 border-ink" value={d.url} onChange={(e) => set("url", e.target.value)} /></div>
          <div>
            <label className="text-sm font-semibold">Skills this event needs</label>
            <div className="mt-1.5 flex gap-2"><Input data-testid="event-skill-input" className="h-11 border-2 border-ink" placeholder="Type a skill, press Enter" value={skill} onChange={(e) => setSkill(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} />
              <button type="button" onClick={addSkill} className="btn-ghost">Add</button></div>
            <div className="mt-3 flex flex-wrap gap-2" data-testid="event-skill-list">{d.skills.map((s) => <span key={s} className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-3 py-1 text-sm font-semibold">{s}<button aria-label={`Remove ${s}`} onClick={() => set("skills", d.skills.filter((x) => x !== s))}><X className="h-3.5 w-3.5" /></button></span>)}</div>
            <p className="mt-2 text-xs text-navy-500">Attendees whose verified code shows these skills get a badge. Changing the list updates the badges straight away.</p>
          </div>
          <button data-testid="event-publish-btn" disabled={busy || d.title.trim().length < 3} onClick={publish} className="btn-sun disabled:opacity-50">{busy && <Loader2 className="h-4 w-4 animate-spin" />}{editId ? "Save changes" : "Publish event"}</button>
        </div>
      </div>
    </Shell>
  );
}
