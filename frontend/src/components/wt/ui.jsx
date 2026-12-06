import { Link } from "react-router-dom";

export const PILLAR_LABELS = {
  structure: "Code Structure",
  hygiene: "API & DB Hygiene",
  production: "Production Readiness",
  viva: "Viva Defense",
};

export const Logo = ({ dark = false, to = "/" }) => (
  <Link to={to} data-testid="wingtern-logo" className="flex items-center gap-2">
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden>
      <rect width="26" height="26" rx="6" fill={dark ? "#10B981" : "#0A2540"} />
      <path d="M5 9l4 9 4-7 4 7 4-9" stroke={dark ? "#0B1117" : "#fff"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span className={`font-display text-xl font-bold tracking-tight ${dark ? "text-white" : "text-navy"}`}>Wingtern</span>
  </Link>
);

export const Mono = ({ children, className = "" }) => (
  <span className={`font-mono font-tnum ${className}`}>{children}</span>
);

export const ConfidencePill = ({ confidence, verified, testid }) => (
  <span
    data-testid={testid}
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium ${
      verified ? "border-signal/40 bg-signal/10 text-signal" : "border-amber-400/40 bg-amber-400/10 text-amber-300"
    }`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${verified ? "bg-signal" : "bg-amber-300"}`} />
    {verified ? "VERIFIED" : "UNVERIFIED"} {Math.round(confidence * 100)}%
  </span>
);

export const PillarBar = ({ id, label, points, max = 25, verified = false, pending = false }) => (
  <div data-testid={`pillar-${id}`} className="space-y-1.5">
    <div className="flex items-baseline justify-between text-sm">
      <span className="font-medium text-navy">{label}</span>
      <Mono className="text-navy">{points.toFixed(1)}<span className="text-navy-300">/{max}</span></Mono>
    </div>
    <div className="h-2 rounded-full bg-navy-100">
      <div
        className={`h-2 rounded-full transition-[width] duration-700 ${pending ? "bg-navy-300" : verified ? "bg-signal" : "bg-navy"}`}
        style={{ width: `${Math.min(100, (points / max) * 100)}%` }}
      />
    </div>
  </div>
);

export const BenchmarkBar = ({ total, benchmark, verified }) => (
  <div data-testid="benchmark-bar" className="space-y-2">
    <div className="relative h-3 rounded-full bg-navy-100">
      <div className={`h-3 rounded-full transition-[width] duration-700 ${verified ? "bg-signal" : "bg-navy"}`} style={{ width: `${Math.min(100, total)}%` }} />
      <div className="absolute -top-1 h-5 w-0.5 bg-navy" style={{ left: `${benchmark}%` }} />
    </div>
    <div className="relative h-4 text-xs text-navy-500">
      <span className="absolute -translate-x-1/2 whitespace-nowrap font-mono" style={{ left: `${benchmark}%` }}>
        internship bar {benchmark}
      </span>
    </div>
  </div>
);

export const SectionLabel = ({ children, className = "" }) => (
  <p className={`font-mono text-xs uppercase tracking-[0.14em] text-navy-500 ${className}`}>{children}</p>
);
