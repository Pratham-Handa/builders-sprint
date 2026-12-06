import { useState } from "react";
import { Link } from "react-router-dom";
import { useClerk } from "@clerk/react";
import { toast } from "sonner";
import { Copy, ExternalLink, Loader2, Linkedin, ShieldCheck, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ShareBar } from "@/components/wt/ShareBar";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

export default function ProfileSettings() {
  const { data, api, reload } = useAppData();
  const p = data.profile;
  const verified = data.history.filter((s) => s.verified);
  const clerk = useClerk();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [drafting, setDrafting] = useState(false);
  const link = `${window.location.origin}/p/${p.handle}`;

  const deleteAccount = async () => {
    setDeleting(true);
    try { await api.del("/account"); toast.success("Your account was deleted."); await clerk.signOut(); window.location.replace("/"); }
    catch (e) { toast.error(errMsg(e)); setDeleting(false); }
  };

  const toggle = async (v) => {
    setBusy(true);
    try { await api.post("/profile/publish", { public: v }); await reload(); toast.success(v ? "Profile is public by link" : "Profile unpublished"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const makeDraft = async (sid) => {
    setDrafting(true);
    try { setDraft((await api.post(`/submissions/${sid}/linkedin`)).draft); }
    catch (e) { toast.error(errMsg(e)); } finally { setDrafting(false); }
  };
  const copy = (t, m) => { navigator.clipboard.writeText(t); toast.success(m); };

  return (
    <Shell>
      <SectionLabel>Verified profile</SectionLabel>
      <h1 className="mt-2 font-display text-4xl font-black tracking-tight sm:text-5xl">Show only what you can defend.</h1>
      <p className="mt-3 max-w-2xl text-navy-500">Your public page lists verified milestones, score history and linked commits. It never shows your email or resume.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section className="space-y-4 rounded-2xl border-2 border-ink bg-white p-6">
          <div className="flex items-center justify-between">
            <div><p className="font-display text-lg font-semibold">Publish by link</p><p className="text-sm text-navy-500">Anyone with the link can see it.</p></div>
            <Switch data-testid="publish-switch" checked={!!p.public} disabled={busy || verified.length === 0} onCheckedChange={toggle} />
          </div>
          {verified.length === 0 && <p data-testid="publish-locked-note" className="rounded-md border-2 border-ink bg-sun-soft px-3 py-2 text-sm text-ink">Pass at least one viva to publish. Unverified work never appears here.</p>}
          {p.public && (
            <div className="flex items-center gap-2 rounded-md bg-navy-50 p-3">
              <Mono data-testid="public-link" className="min-w-0 flex-1 truncate text-xs">{link}</Mono>
              <Button size="icon" variant="ghost" data-testid="copy-profile-link-btn" onClick={() => copy(link, "Link copied")}><Copy className="h-4 w-4" /></Button>
              <Link to={`/p/${p.handle}`} data-testid="view-public-profile-link" target="_blank"><Button size="icon" variant="ghost"><ExternalLink className="h-4 w-4" /></Button></Link>
            </div>
          )}
          {p.public && <div><SectionLabel>Share card</SectionLabel><div className="mt-2"><ShareBar handle={p.handle} name={p.name} /></div></div>}
          <div>
            <SectionLabel>Verified milestones</SectionLabel>
            <ul className="mt-3 space-y-2" data-testid="verified-list">
              {verified.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded-md border border-navy-100 px-3 py-2 text-sm">
                  <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-signal" />{s.contract_title}<span className="font-mono text-xs text-navy-500">{s.repo}</span></span>
                  <Mono className="text-signal-dark">{s.total}</Mono>
                </li>
              ))}
              {verified.length === 0 && <li className="text-sm text-navy-500">None yet.</li>}
            </ul>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border-2 border-ink bg-white p-6">
          <div className="flex items-center gap-2"><Linkedin className="h-5 w-5" /><p className="font-display text-lg font-semibold">LinkedIn draft</p></div>
          <p className="text-sm text-navy-500">Written in your voice from a verified milestone. Edit before you post.</p>
          {verified.length > 0 ? (
            <Button data-testid="generate-linkedin-btn" variant="outline" disabled={drafting} onClick={() => makeDraft(verified[0].id)}>
              {drafting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Draft from {verified[0].contract_title}
            </Button>
          ) : <p className="text-sm text-navy-500">Available after your first verified milestone.</p>}
          {draft && (
            <div>
              <Textarea data-testid="linkedin-draft" rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} />
              <Button data-testid="copy-linkedin-btn" className="mt-3" onClick={() => copy(draft, "Draft copied")}><Copy className="mr-2 h-4 w-4" />Copy post</Button>
            </div>
          )}
        </section>

        <section data-testid="delete-account-section" className="space-y-3 rounded-2xl border-2 border-dashed border-ink bg-white p-6">
          <div className="flex items-center gap-2"><Trash2 className="h-5 w-5" /><p className="font-display text-lg font-semibold">Delete my account</p></div>
          <p className="text-sm text-navy-500">This removes your sign-in, reviews, lessons, events and public profile for good. It cannot be undone.</p>
          <Input data-testid="delete-confirm-input" className="h-10 max-w-xs border-2 border-ink" placeholder='Type DELETE to confirm' value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          <Button data-testid="delete-account-btn" variant="outline" disabled={confirmText !== "DELETE" || deleting} onClick={deleteAccount}>
            {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Delete everything
          </Button>
        </section>
      </div>
    </Shell>
  );
}
