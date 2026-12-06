import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, Loader2, Lock, CheckCircle2, CircleDashed, Github, GraduationCap } from "lucide-react";
import { Mascot } from "@/components/wt/ui";
import { when } from "@/components/wt/EventBell";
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
  const [evs, setEvs] = useState([]);
  useEffect(() => { api.get("/events/for-me").then((r) => setEvs(r.items.slice(0, 2))).catch(() => {}); }, [api]);
  const active = data.contracts.find((c) => c.id === data.active_contract);
  const others = data.contracts.filter((c) => c.id !== data.active_contract);
  const h = data.headline;
  const repos = data.profile.github_evidence?.repos || [];

  const demo = async () => {
    setBusy(true);
    try { const r = await api.post("/demo/load"); await reload(); nav(`/app/score/${r.id}?tour=1&sid=${r.id}`); }
    catch (err) { toast.error(errMsg(err)); setBusy(false); }
  };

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
            <SectionLabel>{`Active milestone ${active.id.replace("c", "")} of 6`}</SectionLabel>
            <h1 data-testid="active-contract-title" className="mt-2 font-display text-4xl font-black tracking-tight sm:text-5xl">{active.title}</h1>
            <p className="mt-3 max-w-2xl text-navy-500">{active.summary} Build whatever you like; the contract only measures the engineering.</p>
            {data.profile.spark && (
              <p className="mt-3 text-sm text-navy-500">Your goal: <span className="font-semibold text-ink">{data.profile.spark.title}</span></p>
            )}
          </div>

          <form onSubmit={submit} className="rise card-ink bg-sun p-6 shadow-[6px_6px_0_#121212]" style={{ animationDelay: "80ms" }}>
            <SectionLabel className="!text-ink">Submit a public repo</SectionLabel>
            <p className="mt-1 text-sm text-ink/80">Paste a GitHub URL. About a minute: parse, three reviewers, confidence gate.</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-500" />
                <Input data-testid="repo-url-input" required className="h-11 border-2 border-ink bg-white pl-9 font-mono text-sm" placeholder="https://github.com/you/your-repo" value={url} onChange={(e) => setUrl(e.target.value)} />
              </div>
              <button data-testid="run-review-btn" type="submit" disabled={busy || !url.trim() || !!data.running_submission_id} className="btn-sun !bg-ink !text-white !shadow-[3px_3px_0_#fff] disabled:opacity-50">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Run review
              </button>
            </div>
            {repos.length === 0 && data.profile.github_username && (
              <p data-testid="repo-picker-unavailable" className="mt-3 text-sm text-ink/80">Your repo list could not be loaded right now. Paste any public repo URL above and it works the same.</p>
            )}
            {repos.length > 0 && (
              <div className="mt-4" data-testid="github-repo-picker">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink/70">Or pick from your GitHub</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {repos.slice(0, 10).map((r) => (
                    <button key={r.url} type="button" data-testid={`pick-repo-${r.name}`} onClick={() => setUrl(r.url)} className="rounded-full border-2 border-ink bg-white px-3 py-1 text-sm font-medium transition-transform hover:-translate-y-0.5">
                      {r.name}{r.language ? <span className="ml-1.5 font-mono text-[11px] text-navy-500">{r.language}</span> : null}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {data.running_submission_id && (
              <p className="mt-3 text-sm"><Link className="font-semibold underline" to={`/app/review/${data.running_submission_id}`}>A review is running. Watch it.</Link></p>
            )}
          </form>

          <div data-testid="learn-strip" className="rise flex flex-wrap items-center gap-4 rounded-2xl border-2 border-dashed border-ink bg-sun-soft p-4" style={{ animationDelay: "110ms" }}>
            <Mascot className="h-14 w-14 shrink-0" />
            <p className="min-w-[14rem] flex-1 text-sm"><b>{data.profile.learn ? "Stuck on a concept?" : "Want a quick lesson before you build?"}</b> I can explain it through something you enjoy. Skip any time, your spot is saved.</p>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {data.lessons_open?.[0] && <Link data-testid="resume-lesson-cta" to={`/app/learn/lesson?${new URLSearchParams({ concept: data.lessons_open[0].concept, interest: data.lessons_open[0].interest, depth: data.lessons_open[0].depth })}`} className="btn-sun !py-2 text-sm">Pick up: {data.lessons_open[0].title}</Link>}
            <Link data-testid="learn-strip-cta" to="/app/learn" className="btn-ghost !py-2 text-sm"><GraduationCap className="h-4 w-4" />{data.lessons_open?.length ? "All lessons" : "Learn first"}</Link>
            </div>
          </div>

          {evs.length > 0 && (
            <div data-testid="events-for-you" className="rise rounded-2xl border-2 border-ink bg-white p-4">
              <SectionLabel>Events that match your verified skills</SectionLabel>
              <ul className="mt-2 space-y-1.5">{evs.map((e) => <li key={e.id}><Link data-testid={`mission-event-${e.id}`} to={`/events/${e.id}`} className="flex flex-wrap items-center justify-between gap-2 text-sm hover:underline"><b>{e.title}</b><span className="text-navy-500">{when(e.days_until)} · {e.matched_skills.slice(0, 3).join(", ")}</span></Link></li>)}</ul>
            </div>
          )}

          <section className="rise card-ink bg-white p-6" style={{ animationDelay: "140ms" }}>
            <div className="flex items-center justify-between">
              <SectionLabel>Rubric checks</SectionLabel>
              <Mono className="text-xs text-navy-500">{active.checks.length} visible, nothing hidden</Mono>
            </div>
            <ul className="mt-4 space-y-3" data-testid="rubric-list">
              {active.checks.map((c, i) => (
                <li key={c.id} className="flex items-start gap-3">
                  <Mono className="mt-0.5 text-sm font-semibold text-navy-300">0{i + 1}</Mono>
                  <div className="flex-1 text-[15px]">{c.text}</div>
                  <span className="rounded-full border border-ink/20 bg-navy-50 px-2 py-0.5 text-[11px] font-medium text-navy-500">{PILLAR_LABELS[c.pillar]}</span>
                </li>
              ))}
            </ul>
          </section>

          {others.length > 0 && (
            <section>
              <SectionLabel>Later milestones</SectionLabel>
              <ul className="mt-3 divide-y divide-navy-100 rounded-2xl border-2 border-ink bg-white">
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
          <div data-testid="headline-card" className="rounded-2xl border-2 border-ink bg-white p-6">
            <SectionLabel>Placement Readiness</SectionLabel>
            {h.contracts_counted ? (
              <>
                <div className="mt-3 flex items-end gap-2">
                  <Mono className="pop text-6xl font-semibold leading-none">{h.total}</Mono>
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
              <div className="mt-3 flex items-center gap-3"><Mascot className="h-20 w-20 shrink-0" /><p className="text-sm text-navy-500">No score yet. Submit your first repo and see exactly where you stand.</p></div>
            )}
            {!h.contracts_counted && (
              <button data-testid="load-demo-btn" type="button" onClick={demo} disabled={busy} className="btn-ghost mt-4 w-full !py-2 text-sm">Take the 30-second tour <ArrowRight className="h-4 w-4" /></button>
            )}
          </div>
          {data.next_unlock && (
            <div data-testid="next-unlock-card" className="rounded-xl border border-ink bg-signal/10 p-6">
              <SectionLabel>Next unlock</SectionLabel>
              <p className="mt-2 font-display text-lg font-semibold">{data.next_unlock.title}</p>
              <Mono className="mt-1 block text-sm text-signal-dark">+{data.next_unlock.points} pts</Mono>
              <Link to={`/app/${data.next_unlock.action === "viva" ? "viva" : "inspect"}/${data.latest_submission_id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">Go <ArrowRight className="h-4 w-4" /></Link>
            </div>
          )}
          <div className="rounded-2xl border-2 border-ink bg-white p-6">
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
