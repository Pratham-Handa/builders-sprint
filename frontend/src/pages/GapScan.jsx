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
  proven: { label: "Proven", icon: Check, cls: "bg-signal/10 text-signal-dark" },
  unproven: { label: "No evidence yet", icon: Minus, cls: "bg-caution-soft text-caution" },
  not_checkable: { label: "Can't be verified from code", icon: HelpCircle, cls: "bg-navy-50 text-navy-500" },
};

export default function GapScan() {
  const { api } = useAppData();
  const [g, setG] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get("/gap").then(setG); }, [api]);
  const refresh = async () => {
    setBusy(true);
    try { setG(await api.post("/gap/refresh")); toast.success("GitHub profile re-scanned"); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  if (!g) return <Shell><p className="text-navy-500">Scanning...</p></Shell>;
  const proven = g.rows.filter((r) => r.status === "proven").length;
  return (
    <Shell>
      <div className="rise">
        <SectionLabel>GitHub reality check</SectionLabel>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">What your resume claims, against what code proves.</h1>
        <p className="mt-3 max-w-2xl text-navy-500">
          {g.rows.length ? <><Mono className="font-semibold text-navy">{proven}/{g.rows.length}</Mono> claimed skills have code evidence so far. Each reviewed repo adds proof.</> : "No claimed skills on file."}
        </p>
      </div>

      {g.starter_mission && (
        <div data-testid="starter-mission-banner" className="mt-8 rounded-xl border border-navy bg-navy-50 p-6">
          <p className="font-display text-xl font-semibold">No repos yet is a starting line, not a failing grade.</p>
          <p className="mt-1 text-navy-500">Your first assignment is a Starter Mission: a tiny HTTP service with two routes and a README.</p>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <div className="overflow-hidden rounded-xl border border-navy-100">
            <div className="grid grid-cols-[1fr_1fr] border-b border-navy-100 bg-navy-50 px-4 py-2.5"><SectionLabel>Resume claims</SectionLabel><SectionLabel>Code proves</SectionLabel></div>
            <ul data-testid="gap-rows" className="divide-y divide-navy-100">
              {g.rows.map((r) => {
                const s = ST[r.status];
                return (
                  <li key={r.skill} data-testid={`gap-row-${r.skill.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`} className="grid grid-cols-1 gap-2 px-4 py-3.5 sm:grid-cols-[1fr_1fr]">
                    <span className="font-medium">{r.skill}</span>
                    <div>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${s.cls}`}><s.icon className="h-3 w-3" />{s.label}</span>
                      <p className="mt-1 break-all font-mono text-xs text-navy-500">{r.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          {g.extras.length > 0 && (
            <div className="mt-6">
              <SectionLabel>Proven but not on your resume</SectionLabel>
              <div className="mt-2 flex flex-wrap gap-2">{g.extras.map((x) => <span key={x.skill} className="rounded-full bg-signal/10 px-3 py-1 text-sm text-signal-dark">{x.skill}</span>)}</div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-xl border border-navy-100 p-5">
            <SectionLabel>GitHub profile</SectionLabel>
            {!g.github_username ? <p className="mt-2 text-sm text-navy-500">No username added. Repo submissions still prove skills.</p> : g.github?.ok ? (
              <div className="mt-2 text-sm">
                <p><Mono className="font-semibold">{g.github.repo_count}</Mono> public repos for <Mono>@{g.github_username}</Mono></p>
                <p className="mt-1 text-navy-500">{Object.entries(g.github.languages || {}).map(([k, v]) => `${k} (${v})`).join(", ") || "No languages detected"}</p>
              </div>
            ) : <p data-testid="github-scan-error" className="mt-2 text-sm text-caution">{g.github?.error || "Not scanned yet."}</p>}
            {g.github_username && <Button data-testid="gap-refresh-btn" variant="outline" size="sm" className="mt-3" onClick={refresh} disabled={busy}><RefreshCw className={`mr-2 h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />Re-scan</Button>}
          </div>
          <Link data-testid="gap-continue-btn" to="/app" className="flex items-center justify-between rounded-xl bg-navy px-5 py-4 text-white transition-colors hover:bg-navy-700">
            <span className="font-display font-semibold">See my first contract</span><ArrowRight className="h-5 w-5" />
          </Link>
        </aside>
      </div>
    </Shell>
  );
}
