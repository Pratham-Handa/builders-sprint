import { Link } from "react-router-dom";
import { MASCOT } from "@/components/wt/brand";

export const PILLAR_LABELS = {
  structure: "Code Structure",
  hygiene: "API & DB Hygiene",
  production: "Production Readiness",
  viva: "Viva Defense",
};

export const PILLAR_META = {
  structure: { scale: 1.4, max: 35, tag: "Core" },
  viva: { scale: 1.4, max: 35, tag: "Core" },
  hygiene: { scale: 0.6, max: 15, tag: "Add-on" },
  production: { scale: 0.6, max: 15, tag: "Add-on" },
};
export const scaled = (k, raw) => Math.round((raw || 0) * PILLAR_META[k].scale * 10) / 10;

export const Logo = ({ dark = false, onSun = false, to = "/" }) => (
  <Link to={to} data-testid="wingtern-logo" className="group flex items-center gap-2.5">
    <span className="relative grid h-9 w-9 place-items-center rounded-[9px] border-2 border-ink bg-ink transition-transform group-hover:-rotate-3">
      <span className="font-display text-[22px] font-black leading-none text-white">W</span>
      <span className="absolute bottom-[5px] right-[4px] h-[6px] w-[6px] bg-sun" />
    </span>
    <span className={`font-display text-[22px] font-extrabold tracking-tight ${dark ? "text-white" : "text-ink"}`}>Wingtern<span className={onSun ? "text-ink" : dark ? "text-sun" : "text-sun-dark"}>.</span></span>
  </Link>
);

export const Mascot = ({ className = "", scanning = false }) => (
  <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative"} ${className}`}>
    <img src={MASCOT} alt="Wingtern mascot, a friendly yellow square" className="bob relative z-10 h-full w-full select-none object-contain" draggable={false} />
    {scanning && <div className="pointer-events-none absolute inset-x-[18%] top-[16%] bottom-[28%] z-20 overflow-hidden rounded-xl"><div className="scan-line h-1 w-full bg-ink/70 shadow-[0_0_14px_3px_rgba(18,18,18,0.35)]" /></div>}
  </div>
);

export const Mono = ({ children, className = "", ...rest }) => (
  <span {...rest} className={`font-mono font-tnum ${className}`}>{children}</span>
);

export const ConfidencePill = ({ confidence, verified, testid }) => (
  <span
    data-testid={testid}
    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium ${
      verified ? "border-signal/60 bg-signal/15 text-signal" : "border-dashed border-slate-400 bg-white/5 text-slate-200"
    }`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${verified ? "bg-signal" : "bg-slate-300"}`} />
    {verified ? "VERIFIED" : "UNVERIFIED"} {Math.round(confidence * 100)}%
  </span>
);

export const PillarBar = ({ id, label, points, max = 25, verified = false, pending = false }) => (
  <div data-testid={`pillar-${id}`} className="space-y-1.5">
    <div className="flex items-baseline justify-between text-sm">
      <span className="font-medium text-navy">{label}</span>
      <Mono className="text-navy">{points.toFixed(1)}<span className="text-navy-300">/{max}</span></Mono>
    </div>
    <div className="h-3 rounded-full border border-ink/20 bg-navy-50">
      <div
        className={`h-3 rounded-full transition-[width] duration-700 ${pending ? "bg-navy-300" : verified ? "bg-signal" : "bg-ink"}`}
        style={{ width: `${Math.min(100, (points / max) * 100)}%` }}
      />
    </div>
  </div>
);

export const BenchmarkBar = ({ total, benchmark, verified }) => (
  <div data-testid="benchmark-bar" className="space-y-2">
    <div className="relative h-4 rounded-full border-2 border-ink bg-white">
      <div className={`h-full rounded-full transition-[width] duration-700 ${verified ? "bg-signal" : "bg-sun"}`} style={{ width: `${Math.min(100, total)}%` }} />
      <div className="absolute -top-2 h-7 w-0.5 bg-ink" style={{ left: `${benchmark}%` }} />
    </div>
    <div className="relative h-4 text-xs text-navy-500">
      <span className="absolute -translate-x-1/2 whitespace-nowrap font-mono" style={{ left: `${benchmark}%` }}>
        internship bar {benchmark}
      </span>
    </div>
  </div>
);

export const SectionLabel = ({ children, className = "" }) => (
  <p className={`font-mono text-xs font-medium uppercase tracking-[0.14em] text-navy-500 ${className}`}>{children}</p>
);
