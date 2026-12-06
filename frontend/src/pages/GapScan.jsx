import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Check, Minus, HelpCircle, RefreshCw, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const ST = {
  proven: { label: "Proven", icon: Check, cls: "bg-signal text-ink font-bold" },
  unproven: { label: "Needs proof", icon: Minus, cls: "bg-sun text-ink font-bold" },
  not_checkable: { label: "Not code-checkable", icon: HelpCircle, cls: "bg-navy-50 text-navy-500" },
};

const TABS = [["all", "All"], ["proven", "Proven"], ["unproven", "Needs proof"], ["not_checkable", "Can't check"]];

export default function GapScan() {
  const { api } = useAppData();
  const [g, setG] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("all");
  useEffect(() => { api.get("/gap").then(setG); }, [api]);
  const refresh = async () => {
    setBusy(true);
    try { setG(await api.post("/gap/refresh")); toast.success("GitHub profile re-scanned"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  if (!g) return <Shell><p className="text-navy-500">Scanning...</p></Shell>;
  const proven = g.rows.filter((r) => r.status === "proven").length;
  const quiet = g.rows.filter((r) => r.status === "not_checkable");
  const cards = tab === "all" ? g.rows.filter((r) => r.status !== "not_checkable") : g.rows.filter((r) => r.status === tab);
  return (
    <Shell>
      <div className="rise">
        <SectionLabel>GitHub reality check</SectionLabel>
        <h1 className="mt-2 font-display text-4xl font-black tracking-tight sm:text-5xl">What your resume claims, against what code proves.</h1>
        <p className="mt-3 max-w-2xl text-navy-500">
          {g.rows.length ? <><Mono className="font-semibold text-navy">{proven}/{g.rows.length}</Mono> claimed skills have code evidence so far. Each reviewed repo adds proof.</> : "No claimed skills on file."}
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <div data-testid="gap-filters" className="flex flex-wrap gap-2">
            {TABS.map(([k, label]) => {
              const n = k === "all" ? g.rows.length : g.rows.filter((r) => r.status === k).length;
              return (
                <button key={k} data-testid={`gap-filter-${k}`} onClick={() => setTab(k)} className={`rounded-full border-2 border-ink px-3 py-1 text-sm font-semibold transition-colors ${tab === k ? "bg-sun" : "bg-white hover:bg-sun/30"}`}>
                  {label} <Mono className="text-xs">{n}</Mono>
                </button>
              );
            })}
          </div>
          <ul data-testid="gap-rows" className="mt-4 grid gap-3 sm:grid-cols-2">
            {cards.map((r) => {
              const s = ST[r.status];
              return (
                <li key={r.skill} data-testid={`gap-row-${r.skill.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`} className={`flex min-w-0 flex-col justify-between rounded-xl border-2 border-ink bg-white p-4 shadow-[3px_3px_0_#121212] ${r.status === "proven" ? "border-l-[8px] border-l-signal" : r.status === "unproven" ? "border-l-[8px] border-l-sun" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0 break-words font-display text-lg font-bold leading-tight">{r.skill}</span>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-ink px-2 py-0.5 text-[11px] ${s.cls}`}><s.icon className="h-3 w-3" />{s.label}</span>
                  </div>
                  <p className="mt-2 break-words font-mono text-xs text-navy-500">{r.detail}</p>
                  {r.status === "unproven" && <Link data-testid={`gap-learn-${r.skill.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`} to={`/app/learn/lesson?${new URLSearchParams({ concept: r.skill, interest: "Everyday life", depth: "quick" })}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline">Learn this first</Link>}
                </li>
              );
            })}
          </ul>
          {tab === "all" && quiet.length > 0 && (
            <div data-testid="gap-quiet" className="mt-5 rounded-xl border-2 border-dashed border-ink/40 p-4">
              <SectionLabel>Can't be verified from code ({quiet.length})</SectionLabel>
              <div className="mt-2 flex flex-wrap gap-2">{quiet.map((r) => <span key={r.skill} className="rounded-full bg-navy-50 px-3 py-1 text-sm text-navy-700">{r.skill}</span>)}</div>
            </div>
          )}
          {g.extras.length > 0 && (
            <div className="mt-6">
              <SectionLabel>Proven but not on your resume</SectionLabel>
              <div className="mt-2 flex flex-wrap gap-2">{g.extras.map((x) => <span key={x.skill} className="rounded-full border-2 border-ink bg-signal/30 px-3 py-1 text-sm font-medium">{x.skill}</span>)}</div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border-2 border-ink bg-white p-5">
            <SectionLabel>GitHub profile</SectionLabel>
            {!g.github_username ? <p className="mt-2 text-sm text-navy-500">No username added. Repo submissions still prove skills.</p> : g.github?.ok ? (
              <div className="mt-2 text-sm">
                <p><Mono className="font-semibold">{g.github.repo_count}</Mono> public repos for <Mono>@{g.github_username}</Mono></p>
                <p className="mt-1 text-navy-500">{Object.entries(g.github.languages || {}).map(([k, v]) => `${k} (${v})`).join(", ") || "No languages detected"}</p>
              </div>
            ) : <p data-testid="github-scan-error" className="mt-2 text-sm text-caution">{g.github?.error || "Not scanned yet."}</p>}
            {g.github_username && <Button data-testid="gap-refresh-btn" variant="outline" size="sm" className="mt-3" onClick={refresh} disabled={busy}><RefreshCw className={`mr-2 h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />Re-scan</Button>}
          </div>
          <Link data-testid="gap-continue-btn" to="/app" className="btn-sun w-full !justify-between !py-4 text-base">
            <span className="font-display text-lg font-bold">{g.submissions_scanned ? "Back to my mission" : "Submit my first repo"}</span><ArrowRight className="h-5 w-5" />
          </Link>
        </aside>
      </div>
    </Shell>
  );
}
