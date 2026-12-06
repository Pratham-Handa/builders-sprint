import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Loader2, Lock, CheckCircle2, CircleDashed, Github } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Shell from "@/components/wt/Shell";
import { Mono, SectionLabel, PILLAR_LABELS } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

export default function Mission() {
  const { data, api, reload } = useAppData();
  const nav = useNavigate();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const active = data.contracts.find((c) => c.id === data.active_contract);
  const others = data.contracts.filter((c) => c.id !== data.active_contract);
  const h = data.headline;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post("/submissions", { contract_id: active.id, repo_url: url.trim() });
      await reload();
      nav(`/app/review/${r.id}`);
    } catch (err) { toast.error(errMsg(err)); setBusy(false); }
  };

  return (
    <Shell>
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          <div className="rise">
            <SectionLabel>{active.starter ? "Starter mission" : `Active milestone ${active.id.replace("c", "")} of 6`}</SectionLabel>
            <h1 data-testid="active-contract-title" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{active.title}</h1>
            <p className="mt-3 max-w-2xl text-navy-500">{active.summary}</p>
            {data.profile.spark && (
              <p className="mt-3 text-sm text-navy-500">Your spark: <span className="font-semibold text-navy">{data.profile.spark.title}</span>. Build this contract around it.</p>
            )}
          </div>

          <section className="rounded-xl border border-navy-100 p-6">
            <div className="flex items-center justify-between">
              <SectionLabel>Rubric checks</SectionLabel>
              <Mono className="text-xs text-navy-500">{active.checks.length} visible, nothing hidden</Mono>
            </div>
            <ul className="mt-4 space-y-3" data-testid="rubric-list">
              {active.checks.map((c, i) => (
                <li key={c.id} className="flex items-start gap-3">
                  <Mono className="mt-0.5 text-xs text-navy-300">0{i + 1}</Mono>
                  <div className="flex-1 text-sm">{c.text}</div>
                  <span className="rounded-full bg-navy-50 px-2 py-0.5 text-[11px] text-navy-500">{PILLAR_LABELS[c.pillar]}</span>
                </li>
              ))}
            </ul>
          </section>

          <form onSubmit={submit} className="rounded-xl border border-navy bg-navy-50 p-6">
            <SectionLabel>Submit a public repo</SectionLabel>
            <p className="mt-2 text-sm text-navy-500">Paste a GitHub URL. Review takes about a minute: parse, three reviewers, confidence gate.</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" />
                <Input data-testid="repo-url-input" required className="bg-white pl-9 font-mono text-sm" placeholder="https://github.com/you/your-repo" value={url} onChange={(e) => setUrl(e.target.value)} />
              </div>
              <Button data-testid="run-review-btn" type="submit" disabled={busy || !url.trim() || !!data.running_submission_id} className="bg-navy hover:bg-navy-700">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Run review
              </Button>
            </div>
            {data.running_submission_id && (
              <p className="mt-3 text-sm"><Link className="font-medium underline" to={`/app/review/${data.running_submission_id}`}>A review is running. Watch it.</Link></p>
            )}
            <p className="mt-3 text-xs text-navy-500">Sign in with GitHub for private repos is planned. Public URLs only for now.</p>
          </form>

          {others.length > 0 && (
            <section>
              <SectionLabel>Later milestones</SectionLabel>
              <ul className="mt-3 divide-y divide-navy-100 rounded-xl border border-navy-100">
                {others.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="flex items-center gap-2 text-navy-700">
                      {c.state === "verified" ? <CheckCircle2 className="h-4 w-4 text-signal" /> : c.state === "attempted" ? <CircleDashed className="h-4 w-4 text-navy-500" /> : <Lock className="h-4 w-4 text-navy-300" />}
                      {c.title}
                    </span>
                    {c.best_total != null ? <Mono className={c.state === "verified" ? "text-signal-dark" : "text-navy-500"}>{c.best_total}</Mono> : <span className="text-xs text-navy-300">{c.stack}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <div data-testid="headline-card" className="rounded-xl border border-navy-100 p-6">
            <SectionLabel>Placement Readiness</SectionLabel>
            {h.contracts_counted ? (
              <>
                <div className="mt-3 flex items-end gap-2">
                  <Mono className="text-5xl font-semibold leading-none">{h.total}</Mono>
                  <Mono className="pb-1 text-navy-300">/100</Mono>
                </div>
                <p className="mt-3 text-xs text-navy-500">Based on {h.contracts_counted} of 6 contracts. {data.verified_headline.contracts_counted ? "" : "No verified milestone yet."}</p>
                {data.latest_submission_id && (
                  <Link data-testid="open-latest-score" to={`/app/score/${data.latest_submission_id}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
                    Open latest score <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-navy-500">No score yet. Submit your first repo and you will see exactly where you stand.</p>
            )}
          </div>
          {data.next_unlock && (
            <div data-testid="next-unlock-card" className="rounded-xl border border-signal/40 bg-signal/5 p-6">
              <SectionLabel>Next unlock</SectionLabel>
              <p className="mt-2 font-display text-lg font-semibold">{data.next_unlock.title}</p>
              <Mono className="mt-1 block text-sm text-signal-dark">+{data.next_unlock.points} pts</Mono>
              <Link to={`/app/${data.next_unlock.action === "viva" ? "viva" : "inspect"}/${data.latest_submission_id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">Go <ArrowRight className="h-4 w-4" /></Link>
            </div>
          )}
          <div className="rounded-xl border border-navy-100 p-6">
            <SectionLabel>Review history</SectionLabel>
            {data.history.length === 0 ? <p className="mt-3 text-sm text-navy-500">Nothing yet.</p> : (
              <ul className="mt-3 space-y-3" data-testid="history-list">
                {data.history.map((s) => (
                  <li key={s.id}>
                    <Link to={s.status === "done" ? `/app/score/${s.id}` : `/app/review/${s.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
                      <span className="min-w-0 truncate font-mono text-xs">{s.repo}</span>
                      {s.status === "done" ? <Mono className={s.verified ? "text-signal-dark" : "text-navy"}>{s.total}</Mono> : <span className="text-xs text-navy-500">{s.status}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </Shell>
  );
}
