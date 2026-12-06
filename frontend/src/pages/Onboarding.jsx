import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FileUp, X, Loader2, ShieldCheck, PenLine, Github, Check, ArrowRight, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo, SectionLabel, Mono, Mascot } from "@/components/wt/ui";
import { BookOpen, Hammer, Lightbulb, ScanSearch, GraduationCap } from "lucide-react";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const STEPS = ["Privacy", "Resume", "GitHub", "Goal", "Why"];
const SAYS = [
  "Quick privacy check. Two ticks and we're in.",
  "Tell me what your resume claims. I'll check it against code.",
  "Show me your GitHub. I read public repos only.",
  "Tell me what you're here for. I'll shape things around it.",
  "Last one. Build whatever you like.",
  "What would you like to do first?",
];

function Consent({ onDone }) {
  const { api } = useAppData();
  const [age, setAge] = useState(false);
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);
  const { reload } = useAppData();
  const nav = useNavigate();
  const demo = async () => {
    setBusy(true);
    try { const r = await api.post("/demo/load"); await reload(); nav(`/app/score/${r.id}?tour=1&sid=${r.id}`); }
    catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };
  const go = async () => {
    setBusy(true);
    try { await api.post("/onboarding/consent", { age_confirmed: age, privacy_accepted: priv }); onDone(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div data-testid="consent-step" className="space-y-5">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tight">Before we read anything</h1>
        <p className="mt-2 text-navy-500">DPDP notice in plain words. Leave any time.</p>
      </div>
      <ul className="space-y-2.5 rounded-2xl border-2 border-ink bg-sun-soft p-5 text-[15px] leading-relaxed">
        <li><b>We keep:</b> name, email, degree, university, claimed skills, GitHub username, your reviews and scores.</li>
        <li><b>We don't keep:</b> your resume PDF. It is read once in memory, then discarded.</li>
        <li><b>AI sees:</b> parsed structure and code from repos you submit. Nothing is scraped elsewhere.</li>
        <li><b>Public only if you publish:</b> name, university, verified milestones, score. Never your email.</li>
      </ul>
      <label className="flex cursor-pointer items-start gap-3 text-[15px]">
        <Checkbox data-testid="consent-age-checkbox" checked={age} onCheckedChange={(v) => setAge(!!v)} className="mt-1 h-5 w-5 border-2 border-ink data-[state=checked]:bg-ink" />
        I am 18 or older, or I have a parent or guardian's consent.
      </label>
      <label className="flex cursor-pointer items-start gap-3 text-[15px]">
        <Checkbox data-testid="consent-privacy-checkbox" checked={priv} onCheckedChange={(v) => setPriv(!!v)} className="mt-1 h-5 w-5 border-2 border-ink data-[state=checked]:bg-ink" />
        I have read the privacy notice and agree to this processing.
      </label>
      <Button data-testid="consent-continue-btn" disabled={!(age && priv) || busy} onClick={go}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}Continue
      </Button>
      <div className="rounded-xl border-2 border-dashed border-ink/40 p-4">
        <p className="text-sm text-navy-500">Judging or just looking around? A ready-made verified student walks you through score, inspector, viva and profile.</p>
        <button data-testid="load-demo-btn" type="button" onClick={demo} disabled={busy} className="btn-ghost mt-3 !py-2 text-sm">Take the 30-second tour <ArrowRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

function Resume({ onDone }) {
  const { api, data } = useAppData();
  const p = data.profile;
  const [mode, setMode] = useState("resume");
  const [f, setF] = useState({ degree: p.degree || "", university: p.university || "", grad_year: p.grad_year || "" });
  const [skills, setSkills] = useState(p.claimed_skills || []);
  const [skillInput, setSkillInput] = useState("");
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);

  const addSkill = () => {
    const v = skillInput.trim();
    if (v && !skills.includes(v)) setSkills([...skills, v]);
    setSkillInput("");
  };
  const upload = async (file) => {
    if (!file) return;
    setReading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await api.post("/onboarding/resume", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setF((x) => ({ ...x, degree: r.degree || x.degree, university: r.university || x.university, grad_year: r.grad_year || x.grad_year }));
      setSkills(r.claimed_skills);
      setMode("manual");
      toast.success(`Found ${r.claimed_skills.length} claimed skills. Resume discarded. Check them below.`);
    } catch (e) { toast.error(errMsg(e)); } finally { setReading(false); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const pending = skillInput.trim();
      const all = pending && !skills.includes(pending) ? [...skills, pending] : skills;
      await api.put("/onboarding/details", { ...f, grad_year: f.grad_year ? Number(f.grad_year) : null, claimed_skills: all });
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const ok = f.degree.trim() && f.university.trim() && (skills.length > 0 || skillInput.trim());
  return (
    <div data-testid="about-step" className="space-y-5">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tight">What does your resume claim?</h1>
        <p className="mt-2 text-navy-500">Upload the PDF, or type it. We compare claims with code.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-xl border-2 border-ink bg-navy-50 p-1">
        {[["resume", "Upload resume", FileUp], ["manual", "Type it in", PenLine]].map(([k, l, I]) => (
          <button key={k} data-testid={`about-mode-${k}`} onClick={() => setMode(k)} className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors ${mode === k ? "bg-sun" : "text-navy-500 hover:text-ink"}`}><I className="h-4 w-4" />{l}</button>
        ))}
      </div>
      {mode === "resume" && (
        <label data-testid="resume-dropzone" className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink bg-white p-8 text-center transition-colors hover:bg-sun-soft">
          {reading ? <Loader2 className="h-7 w-7 animate-spin" /> : <FileUp className="h-7 w-7" />}
          <span className="font-semibold">{reading ? "Reading in memory..." : "Choose a PDF resume (max 5 MB)"}</span>
          <span className="flex items-center gap-1.5 text-xs text-navy-500"><ShieldCheck className="h-3.5 w-3.5" />Read once, never stored</span>
          <input data-testid="resume-file-input" type="file" accept="application/pdf" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="text-sm font-semibold">Degree</label><Input data-testid="about-degree-input" className="mt-1.5 h-11 border-2 border-ink" placeholder="B.Tech Computer Engineering" value={f.degree} onChange={(e) => setF({ ...f, degree: e.target.value })} /></div>
        <div><label className="text-sm font-semibold">University / college</label><Input data-testid="about-university-input" className="mt-1.5 h-11 border-2 border-ink" placeholder="University of Mumbai" value={f.university} onChange={(e) => setF({ ...f, university: e.target.value })} /></div>
        <div><label className="text-sm font-semibold">Graduation year</label><Input data-testid="about-year-input" className="mt-1.5 h-11 border-2 border-ink" inputMode="numeric" placeholder="2027" value={f.grad_year} onChange={(e) => setF({ ...f, grad_year: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></div>
      </div>
      <div>
        <label className="text-sm font-semibold">Skills your resume claims</label>
        <div className="mt-1.5 flex gap-2">
          <Input data-testid="about-skill-input" className="h-11 border-2 border-ink" placeholder="Type a skill, press Enter" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} />
          <Button data-testid="about-skill-add-btn" type="button" variant="outline" className="h-11" onClick={addSkill}>Add</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" data-testid="about-skill-list">
          {skills.map((s) => (
            <span key={s} className="pop inline-flex items-center gap-1 rounded-full border-2 border-ink bg-sun px-3 py-1 text-sm font-semibold">{s}
              <button aria-label={`Remove ${s}`} onClick={() => setSkills(skills.filter((x) => x !== s))}><X className="h-3.5 w-3.5" /></button></span>
          ))}
        </div>
      </div>
      <Button data-testid="about-continue-btn" disabled={!ok || busy} onClick={save}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}Continue
      </Button>
    </div>
  );
}

function GithubStep({ onDone }) {
  const { api, data } = useAppData();
  const [gh, setGh] = useState(data.profile.github_username ? `github.com/${data.profile.github_username}` : "");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const scan = async () => {
    setBusy(true);
    try { setRes(await api.put("/onboarding/github", { github: gh })); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const g = res?.github;
  const proceed = async () => {
    if (gh.trim() && !res) {
      setBusy(true);
      try { await api.put("/onboarding/github", { github: gh }); } catch (e) { toast.error(errMsg(e)); setBusy(false); return; }
      setBusy(false);
    }
    onDone();
  };
  return (
    <div data-testid="github-step" className="space-y-5">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tight">Now your GitHub profile</h1>
        <p className="mt-2 text-navy-500">We parse your public profile to check your claims. Paste your username or profile link.</p>
      </div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-500" />
          <Input data-testid="github-input" className="h-11 border-2 border-ink pl-9 font-mono text-sm" placeholder="github.com/yourname or @yourname" value={gh} onChange={(e) => setGh(e.target.value)} onKeyDown={(e) => e.key === "Enter" && gh.trim() && scan()} />
        </div>
        <Button data-testid="github-scan-btn" className="h-11" disabled={!gh.trim() || busy} onClick={scan}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Scan profile</Button>
      </div>

      {res && g?.ok && (
        <div data-testid="github-result" className="pop rounded-2xl border-2 border-ink bg-white p-5">
          <p className="flex items-center gap-2 font-semibold"><Check className="h-5 w-5 rounded-full bg-signal p-0.5 text-ink" />Found <Mono>{g.repo_count}</Mono> public repos for <Mono>@{res.username}</Mono></p>
          <div className="mt-3 flex flex-wrap gap-2">{Object.entries(g.languages || {}).map(([k, v]) => <span key={k} className="rounded-full border-2 border-ink bg-sun-soft px-3 py-0.5 text-sm font-semibold">{k} <Mono className="text-xs">{v}</Mono></span>)}</div>
        </div>
      )}
      {res && g && !g.ok && (
        <p data-testid="github-error" className="rounded-xl border-2 border-ink bg-sun-soft p-4 text-sm">{g.error}</p>
      )}

      <div className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-navy-300 p-4 text-sm text-navy-500">
        <Bot className="mt-0.5 h-5 w-5 shrink-0" />
        <p><b className="text-ink">Wingtern GitHub bot</b> (auto-review on every push) is coming next. For now you submit repos by link, which takes 10 seconds.</p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button data-testid="github-continue-btn" disabled={busy} onClick={proceed}>Continue <ArrowRight className="h-4 w-4" /></Button>
        {!res && <button data-testid="github-skip-btn" className="text-sm font-semibold underline underline-offset-4" onClick={onDone}>Skip for now</button>}
      </div>
    </div>
  );
}

const INTENTS = [
  ["learn", "Learn new concepts", "Short lessons on the building blocks, one at a time.", BookOpen],
  ["understand", "Understand them deeply", "Why things work, where the shortcuts break, and the trade-offs.", Lightbulb],
  ["build", "Build something that stands out", "Skip the theory. Ship a project recruiters remember.", Hammer],
];
const CHIPS = ["Cricket", "Bollywood", "Mumbai local trains", "Street food", "Gaming", "Anime", "Kirana store", "Music"];

function Goal({ onDone }) {
  const { api } = useAppData();
  const [intent, setIntent] = useState("");
  const [picks, setPicks] = useState([]);
  const [busy, setBusy] = useState(false);
  const toggle = (c) => setPicks((p) => p.includes(c) ? p.filter((x) => x !== c) : p.length < 3 ? [...p, c] : p);
  const go = async () => {
    setBusy(true);
    try { await api.put("/learn/prefs", { intent, interests: picks }); onDone(); }
    catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };
  return (
    <div data-testid="goal-step" className="space-y-5">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tight">What are you here for?</h1>
        <p className="mt-2 text-navy-500">Pick the one that fits today. You can change it later.</p>
      </div>
      <div className="grid gap-3">
        {INTENTS.map(([k, t, d, I]) => (
          <button key={k} data-testid={`intent-${k}`} onClick={() => setIntent(k)} className={`card-ink card-lift flex items-start gap-4 p-4 text-left ${intent === k ? "bg-sun" : "bg-white"}`}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border-2 border-ink bg-white"><I className="h-5 w-5" /></span>
            <span><b className="block text-lg">{t}</b><span className="text-sm text-ink/70">{d}</span></span>
          </button>
        ))}
      </div>
      <div>
        <p className="text-sm font-semibold">What do you enjoy? <span className="font-normal text-navy-500">(pick up to 3, I'll explain things through them)</span></p>
        <div className="mt-2 flex flex-wrap gap-2">{CHIPS.map((c) => <button key={c} data-testid={`goal-chip-${c.toLowerCase().replace(/\W+/g, "-")}`} onClick={() => toggle(c)} className={`rounded-full border-2 border-ink px-3 py-1 text-sm font-semibold ${picks.includes(c) ? "bg-sun" : "bg-white hover:bg-sun-soft"}`}>{c}</button>)}</div>
      </div>
      <Button data-testid="goal-continue-btn" disabled={!intent || busy} onClick={go}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Continue <ArrowRight className="h-4 w-4" /></Button>
    </div>
  );
}

function First() {
  const nav = useNavigate();
  return (
    <div data-testid="first-step" className="space-y-5">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tight">What would you like to do first?</h1>
        <p className="mt-2 text-navy-500">Neither choice locks anything. You can do the other one whenever you like.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <button data-testid="first-learn-btn" onClick={() => nav("/app/learn")} className="card-ink card-lift bg-sun p-5 text-left"><GraduationCap className="h-6 w-6" /><b className="mt-3 block font-display text-xl">Teach me a concept</b><span className="text-sm">A short lesson through something you enjoy.</span></button>
        <button data-testid="first-scan-btn" onClick={() => nav("/app/gap")} className="card-ink card-lift bg-white p-5 text-left"><ScanSearch className="h-6 w-6" /><b className="mt-3 block font-display text-xl">Scan my repo now</b><span className="text-sm">See what your resume proves, then submit a repo.</span></button>
      </div>
    </div>
  );
}

const IDEAS = ["Local train crowd reporter", "Tiffin subscription tracker", "Society maintenance desk", "Kirana stock ledger", "Campus lost and found"];

function Why({ onDone }) {
  const { api } = useAppData();
  const [idea, setIdea] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await api.put("/spark", { title: idea.trim(), description: idea.trim() ? "A project goal the student chose." : "", custom: true }); onDone(); }
    catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };
  return (
    <div data-testid="why-step" className="space-y-5">
      <div>
        <h1 className="font-display text-4xl font-black tracking-tight">Why Wingtern exists</h1>
        <p className="mt-3 text-lg leading-relaxed">Resumes are cheap to write and recruiters know it. Your code is the one thing that can't be faked, so we turn it into evidence you can defend.</p>
      </div>
      <ol className="space-y-3">
        {[["Build anything.", "A train-crowd app or your own idea. Nobody assigns you a project."], ["Submit the repo link.", "Paste any public GitHub URL. We read the real code."], ["Defend it.", "Get findings tied to file and line, answer a short viva, and your score becomes verified."]].map(([t, d], i) => (
          <li key={t} className="flex gap-4 rounded-2xl border-2 border-ink bg-white p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border-2 border-ink bg-sun font-mono font-bold">{i + 1}</span>
            <p className="text-[15px]"><b>{t}</b> <span className="text-navy-500">{d}</span></p>
          </li>
        ))}
      </ol>
      <div>
        <label className="text-sm font-semibold">What do you want to build? <span className="font-normal text-navy-500">(optional, we frame feedback around it)</span></label>
        <Textarea data-testid="spark-custom-input" className="mt-1.5 border-2 border-ink" rows={2} maxLength={120} placeholder="e.g. A fee-reminder tool for my cousin's coaching classes" value={idea} onChange={(e) => setIdea(e.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2">{IDEAS.map((i) => <button key={i} data-testid={`idea-chip-${i.split(" ")[0].toLowerCase()}`} onClick={() => setIdea(i)} className="rounded-full border-2 border-ink bg-white px-3 py-1 text-sm font-medium transition-colors hover:bg-sun">{i}</button>)}</div>
      </div>
      <Button data-testid="spark-continue-btn" disabled={busy} onClick={go}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}Take me in <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function Onboarding() {
  const { data, reload } = useAppData();
  const nav = useNavigate();
  const p = data.profile;
  const [step, setStep] = useState(p.consent ? (p.degree ? 2 : 1) : 0);
  useEffect(() => { if (p.onboarded && step < 5) nav("/app", { replace: true }); }, []); // eslint-disable-line
  const next = async (to) => { await reload(); if (to) nav(to); else setStep((s) => s + 1); };
  return (
    <div className="min-h-screen bg-[#FFFEFA] font-body text-ink">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4"><Logo to="/app" /></header>
      <div className="mx-auto grid max-w-5xl gap-10 px-4 pb-16 lg:grid-cols-[1.4fr_0.6fr]">
        <div>
          <div className="mb-8 flex items-center gap-3" data-testid="onboarding-progress">
            {STEPS.map((s, i) => (
              <div key={s} className="flex flex-1 flex-col gap-1.5">
                <div className={`h-2 rounded-full border-2 border-ink ${i < step ? "bg-ink" : i === step ? "bg-sun" : "bg-white"}`} />
                <SectionLabel className={i === step ? "!text-ink font-semibold" : ""}><Mono>0{i + 1}</Mono><span className="hidden sm:inline"> {s}</span></SectionLabel>
              </div>
            ))}
          </div>
          <div key={step} className="rise">
            {step === 0 && <Consent onDone={() => next()} />}
            {step === 1 && <Resume onDone={() => next()} />}
            {step === 2 && <GithubStep onDone={() => next()} />}
            {step === 3 && <Goal onDone={() => next()} />}
            {step === 4 && <Why onDone={() => next()} />}
            {step === 5 && <First />}
          </div>
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-10 text-center">
            <div className="pop relative mx-auto mb-3 w-full rounded-2xl border-2 border-ink bg-white p-3 text-left text-sm font-medium after:absolute after:-bottom-2 after:left-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:rotate-45 after:border-b-2 after:border-r-2 after:border-ink after:bg-white after:content-['']" key={`say-${step}`}>{SAYS[step]}</div>
            <Mascot className="mx-auto h-48 w-48" scanning={step === 2} />
          </div>
        </aside>
      </div>
    </div>
  );
}
