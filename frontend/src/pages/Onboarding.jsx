import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FileUp, X, Loader2, ShieldCheck, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo, SectionLabel, Mono } from "@/components/wt/ui";
import { useAppData } from "@/lib/appdata";
import { errMsg } from "@/lib/api";

const STEPS = ["Privacy", "About you", "Problem spark"];

function Consent({ onDone }) {
  const { api } = useAppData();
  const [age, setAge] = useState(false);
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await api.post("/onboarding/consent", { age_confirmed: age, privacy_accepted: priv }); onDone(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div data-testid="consent-step" className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Before we read anything</h1>
        <p className="mt-2 text-navy-500">Plain-language notice under India's DPDP Act. Short, and you can leave any time.</p>
      </div>
      <ul className="space-y-3 rounded-lg border border-navy-100 bg-navy-50 p-5 text-sm leading-relaxed text-navy-700">
        <li><b>What we keep:</b> your name, email, degree, university, the skills you claim, your GitHub username, your repo reviews and scores.</li>
        <li><b>What we don't keep:</b> your resume PDF. It is read once in memory to pull out claimed skills, then discarded.</li>
        <li><b>What AI sees:</b> parsed structure and code from repos you submit. Nothing is scraped from other sites.</li>
        <li><b>What is public:</b> only if you publish: name, university, verified milestones and score. Never your email.</li>
        <li><b>Your control:</b> unpublish any time. Ask for deletion by writing to the team.</li>
      </ul>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <Checkbox data-testid="consent-age-checkbox" checked={age} onCheckedChange={(v) => setAge(!!v)} className="mt-0.5" />
        I confirm I am 18 or older, or I have a parent or guardian's consent to use Wingtern.
      </label>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <Checkbox data-testid="consent-privacy-checkbox" checked={priv} onCheckedChange={(v) => setPriv(!!v)} className="mt-0.5" />
        I have read the privacy notice above and agree to this processing.
      </label>
      <Button data-testid="consent-continue-btn" disabled={!(age && priv) || busy} onClick={go} className="bg-navy hover:bg-navy-700">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Continue
      </Button>
    </div>
  );
}

function About({ onDone }) {
  const { api, data } = useAppData();
  const p = data.profile;
  const [mode, setMode] = useState("resume");
  const [f, setF] = useState({ degree: p.degree || "", university: p.university || "", grad_year: p.grad_year || "", github_username: p.github_username || "", no_repos: !!p.no_repos });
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
      toast.success(`Read ${r.claimed_skills.length} claimed skills. Resume discarded. Check and edit below.`);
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
    <div data-testid="about-step" className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">What does your resume claim?</h1>
        <p className="mt-2 text-navy-500">We compare these claims with what your code proves. Upload a PDF or type them in.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-navy-50 p-1">
        {[["resume", "Upload resume", FileUp], ["manual", "Enter manually", PenLine]].map(([k, l, I]) => (
          <button key={k} data-testid={`about-mode-${k}`} onClick={() => setMode(k)} className={`flex items-center justify-center gap-2 rounded-md py-2 text-sm font-medium transition-colors ${mode === k ? "bg-white shadow-sm" : "text-navy-500"}`}><I className="h-4 w-4" />{l}</button>
        ))}
      </div>
      {mode === "resume" && (
        <label data-testid="resume-dropzone" className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-navy-300 bg-white p-8 text-center transition-colors hover:bg-navy-50">
          {reading ? <Loader2 className="h-6 w-6 animate-spin" /> : <FileUp className="h-6 w-6 text-navy-500" />}
          <span className="text-sm font-medium">{reading ? "Reading in memory..." : "Choose a PDF resume (max 5 MB)"}</span>
          <span className="flex items-center gap-1.5 text-xs text-navy-500"><ShieldCheck className="h-3.5 w-3.5" />Read once, never stored</span>
          <input data-testid="resume-file-input" type="file" accept="application/pdf" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="text-sm font-medium">Degree</label><Input data-testid="about-degree-input" className="mt-1.5" placeholder="B.Tech Computer Engineering" value={f.degree} onChange={(e) => setF({ ...f, degree: e.target.value })} /></div>
        <div><label className="text-sm font-medium">University / college</label><Input data-testid="about-university-input" className="mt-1.5" placeholder="University of Mumbai" value={f.university} onChange={(e) => setF({ ...f, university: e.target.value })} /></div>
        <div><label className="text-sm font-medium">Graduation year</label><Input data-testid="about-year-input" className="mt-1.5" inputMode="numeric" placeholder="2027" value={f.grad_year} onChange={(e) => setF({ ...f, grad_year: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></div>
        <div><label className="text-sm font-medium">GitHub username <span className="text-navy-300">(optional)</span></label><Input data-testid="about-github-input" className="mt-1.5" placeholder="octocat" value={f.github_username} onChange={(e) => setF({ ...f, github_username: e.target.value })} /></div>
      </div>
      <div>
        <label className="text-sm font-medium">Skills your resume claims</label>
        <div className="mt-1.5 flex gap-2">
          <Input data-testid="about-skill-input" placeholder="Type a skill, press Enter" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} />
          <Button data-testid="about-skill-add-btn" type="button" variant="outline" onClick={addSkill}>Add</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2" data-testid="about-skill-list">
          {skills.map((s) => (
            <span key={s} className="inline-flex items-center gap-1 rounded-full border border-navy-100 bg-navy-50 px-3 py-1 text-sm">{s}
              <button aria-label={`Remove ${s}`} onClick={() => setSkills(skills.filter((x) => x !== s))}><X className="h-3.5 w-3.5 text-navy-500" /></button></span>
          ))}
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <Checkbox data-testid="about-no-repos-checkbox" checked={f.no_repos} onCheckedChange={(v) => setF({ ...f, no_repos: !!v })} className="mt-0.5" />
        I don't have any projects on GitHub yet. Give me a Starter Mission instead of a failing grade.
      </label>
      <Button data-testid="about-continue-btn" disabled={!ok || busy} onClick={save} className="bg-navy hover:bg-navy-700">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Continue
      </Button>
    </div>
  );
}

function Spark({ onDone }) {
  const { api } = useAppData();
  const [sparks, setSparks] = useState([]);
  const [sel, setSel] = useState(null);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get("/sparks").then(setSparks); }, [api]);
  const save = async () => {
    setBusy(true);
    try {
      const body = custom.trim() ? { title: custom.trim().slice(0, 120), description: "A personal goal the student chose.", custom: true } : { title: sel.title, description: sel.description };
      await api.put("/spark", body);
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div data-testid="spark-step" className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">What do you actually want to build?</h1>
        <p className="mt-2 text-navy-500">Pick a problem you care about. Every piece of feedback gets framed around it.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sparks.map((s) => (
          <button key={s.id} data-testid={`spark-option-${s.id}`} onClick={() => { setSel(s); setCustom(""); }}
            className={`rounded-lg border p-4 text-left transition-colors ${sel?.id === s.id && !custom ? "border-navy bg-navy-50" : "border-navy-100 hover:border-navy-300"}`}>
            <p className="font-display font-semibold">{s.title}</p>
            <p className="mt-1 text-sm text-navy-500">{s.description}</p>
          </button>
        ))}
      </div>
      <div>
        <label className="text-sm font-medium">Or describe your own goal</label>
        <Textarea data-testid="spark-custom-input" className="mt-1.5" rows={2} maxLength={120} placeholder="e.g. A fee-reminder tool for my cousin's coaching classes" value={custom} onChange={(e) => { setCustom(e.target.value); if (e.target.value) setSel(null); }} />
      </div>
      <Button data-testid="spark-continue-btn" disabled={(!sel && custom.trim().length < 3) || busy} onClick={save} className="bg-navy hover:bg-navy-700">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}See my reality check
      </Button>
    </div>
  );
}

export default function Onboarding() {
  const { data, reload } = useAppData();
  const nav = useNavigate();
  const p = data.profile;
  const [step, setStep] = useState(p.consent ? (p.degree ? 2 : 1) : 0);
  const next = async (to) => { await reload(); if (to) nav(to); else setStep(step + 1); };
  return (
    <div className="min-h-screen bg-white font-body text-navy">
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4"><Logo to="/app" /></header>
      <div className="mx-auto max-w-3xl px-4 pb-16">
        <div className="mb-8 flex items-center gap-3" data-testid="onboarding-progress">
          {STEPS.map((s, i) => (
            <div key={s} className="flex flex-1 flex-col gap-1.5">
              <div className={`h-1 rounded-full ${i <= step ? "bg-navy" : "bg-navy-100"}`} />
              <SectionLabel className={i === step ? "!text-navy" : ""}><Mono>0{i + 1}</Mono> {s}</SectionLabel>
            </div>
          ))}
        </div>
        {step === 0 && <Consent onDone={() => next()} />}
        {step === 1 && <About onDone={() => next()} />}
        {step === 2 && <Spark onDone={() => next("/app/gap")} />}
      </div>
    </div>
  );
}
