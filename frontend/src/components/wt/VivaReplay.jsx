import { Link } from "react-router-dom";
import { Lightbulb, SkipForward, RotateCcw, BookOpen, Search, Sparkles } from "lucide-react";
import { useAppData } from "@/lib/appdata";
import { Mono, SectionLabel } from "@/components/wt/ui";

const STUDY = {
  entry: ["Routing and request lifecycle", "A route maps a URL + method to one function. Trace one request from the browser to the response.", "how http request reaches route handler fastapi express"],
  validation: ["Input validation", "Never trust incoming data. Schemas reject bad values before your logic runs.", "request validation pydantic zod why it matters"],
  auth: ["Authentication vs authorization", "Authentication proves who you are. Authorization decides what you may do. Passwords are hashed, never stored.", "authentication vs authorization jwt password hashing"],
  logic: ["Separating business logic", "Keep rules in plain functions, away from routes and storage, so they are easy to test and reuse.", "separation of concerns service layer backend"],
  models: ["Data modelling", "Decide which fields a record needs, what is derived, and what belongs in a separate model.", "database schema design normalization basics"],
  db: ["Why a database layer", "Data that must survive a restart lives in a database. One layer talks to it so queries stay in one place.", "why use a database persistence orm vs raw queries"],
  config: ["Config and secrets", "Settings live in environment variables, not in code. Secrets never get committed.", "twelve factor app config environment variables"],
  errors: ["Error handling", "Failures should become clear responses with the right status code, not crashes or silent bugs.", "api error handling http status codes best practices"],
  tests: ["Automated tests", "Tests prove a change did not break behaviour. Start with the riskiest function.", "unit testing basics pytest jest what to test"],
  deploy: ["Deploying beyond your laptop", "A Dockerfile or Procfile plus CI makes the app run the same everywhere.", "dockerize app basics ci cd github actions"],
  docs: ["README that helps", "Say what it does, how to run it, and one screenshot. It is the first thing a recruiter reads.", "how to write a good github readme"],
  source: ["Project structure", "Group files by responsibility so a new reader finds things in seconds.", "how to structure a backend project folders"],
  why: ["Explaining a design choice", "Name what you chose, one alternative you skipped, and the trade-off. That is the answer interviewers want.", "how to explain technical decisions in interviews trade-offs"],
};

const pts = (g) => Math.round(g.score * 50) / 10;

export function VivaReplay({ viva }) {
  const { data } = useAppData();
  const interest = data.profile.learn?.interests?.[0] || "Everyday life";
  const qs = viva.questions;
  const blockLabel = (id) => viva.map.find((b) => b.id === id)?.label;
  const study = [];
  qs.forEach((q) => {
    if (!q.grade || q.grade.score >= 0.8) return;
    const key = q.kind === "block" ? q.answer_block : "why";
    const [title, text, search] = STUDY[key] || STUDY.why;
    if (!study.some((s) => s.title === title)) study.push({ key, title, text, search, from: q.id, extra: q.kind === "why" ? q.grade.missing_concept : "" });
  });
  return (
    <section data-testid="viva-replay" className="mt-6 rounded-2xl border-2 border-ink bg-white p-5">
      <SectionLabel>Viva replay</SectionLabel>
      <ul className="mt-3 divide-y-2 divide-dashed divide-ink/15">
        {qs.map((q, i) => (
          <li key={q.id} data-testid={`replay-row-${q.id}`} className="grid gap-2 py-3 sm:grid-cols-[2rem_1fr_auto]">
            <Mono className="text-sm font-bold text-navy-500">Q{i + 1}</Mono>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{q.question}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-navy-500">
                {q.kind === "block" && q.answer_block && <span>Answer: <b className="text-ink">{blockLabel(q.answer_block)}</b></span>}
                {q.hinted && <span className="inline-flex items-center gap-1"><Lightbulb className="h-3 w-3" />hint -1.5</span>}
                {q.status === "skipped" && <span className="inline-flex items-center gap-1"><SkipForward className="h-3 w-3" />skipped -5</span>}
                {q.kind === "block" && q.attempts === 2 && q.status === "answered" && q.grade.score > 0 && <span className="inline-flex items-center gap-1"><RotateCcw className="h-3 w-3" />second try -2</span>}
              </div>
              {q.grade?.missing_concept && q.kind === "why" && <p className="mt-1 text-xs text-navy-500">Add next time: {q.grade.missing_concept}</p>}
            </div>
            <Mono className={`self-start rounded-md border-2 border-ink px-2 py-0.5 text-sm font-bold ${q.grade && q.grade.score >= 0.6 ? "bg-signal" : "bg-white"}`}>{q.grade ? pts(q.grade) : "-"}/5</Mono>
          </li>
        ))}
      </ul>
      {study.length > 0 && (
        <div data-testid="viva-study" className="mt-4 rounded-xl border-2 border-ink bg-sun/25 p-4">
          <p className="flex items-center gap-2 font-display text-lg font-bold"><BookOpen className="h-5 w-5" />Study these next</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {study.map((s) => (
              <li key={s.title} className="rounded-lg border-2 border-ink bg-white p-3">
                <p className="font-semibold">{s.title}</p>
                <p className="mt-1 text-sm text-navy-700">{s.text}</p>
                {s.extra && <p className="mt-1 text-xs text-navy-500">{s.extra}</p>}
                <Link data-testid={`study-learn-${s.key}`} to={`/app/learn/lesson?${new URLSearchParams({ concept: ["why", "source"].includes(s.key) ? s.title : s.key, interest, depth: "quick" })}`} className="mt-2 mr-3 inline-flex items-center gap-1 text-xs font-semibold underline"><Sparkles className="h-3 w-3" />Explain it my way</Link>
                <a href={`https://www.google.com/search?q=${encodeURIComponent(s.search)}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline"><Search className="h-3 w-3" />Search this topic</a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
