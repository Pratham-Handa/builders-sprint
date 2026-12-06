import { useEffect, useState } from "react";
import { ArrowRight, ArrowLeft, ArrowDown, Check, Ban } from "lucide-react";

const TINT = {
  entry: "#F9CF17", validation: "#8CC8FF", auth: "#FF9B85", logic: "#C9B6FF", models: "#7ED9A6", db: "#FFC36B",
  config: "#8CC8FF", errors: "#FF9B85", tests: "#7ED9A6", deploy: "#C9B6FF", docs: "#FFC36B", source: "#F9CF17",
};

function useCols() {
  const get = () => (typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches ? 3 : 2);
  const [c, setC] = useState(get);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 640px)");
    const f = () => setC(get());
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return c;
}

const Flow = ({ dir }) => {
  const cls = "absolute z-10 grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-white";
  if (dir === "down") return <span className={`${cls} -bottom-[22px] left-1/2 -translate-x-1/2`}><ArrowDown className="h-3.5 w-3.5" /></span>;
  if (dir === "left") return <span className={`${cls} -left-[22px] top-1/2 -translate-y-1/2`}><ArrowLeft className="h-3.5 w-3.5" /></span>;
  return <span className={`${cls} -right-[22px] top-1/2 -translate-y-1/2`}><ArrowRight className="h-3.5 w-3.5" /></span>;
};

function Tile({ b, st, flow, onPick }) {
  const cleared = st.cleared, dead = st.eliminated;
  return (
    <div className="relative">
      <button
        type="button"
        data-testid={`map-block-${b.id}`}
        onClick={() => onPick(b.id)}
        disabled={dead}
        aria-pressed={st.selected}
        className={`relative flex min-h-[84px] w-full flex-col items-start justify-between rounded-xl border-2 border-ink p-3 text-left transition-[transform,box-shadow,opacity] duration-200 ${
          st.selected ? "-translate-x-0.5 -translate-y-0.5 shadow-[5px_5px_0_#121212]" : "shadow-[3px_3px_0_#121212] hover:-translate-x-px hover:-translate-y-px"
        } ${cleared ? "tile-cleared" : ""} ${dead ? "cursor-not-allowed opacity-40 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,rgba(18,18,18,.12)_6px_8px)]" : ""} ${st.wrong ? "tile-shake" : ""}`}
        style={{ background: dead ? "#fff" : TINT[b.id] || "#F9CF17" }}
      >
        <span className="font-display text-[15px] font-extrabold leading-tight text-ink">{b.label}</span>
        <span className="mt-2 w-full truncate font-mono text-[11px] text-ink/70">{b.file ? `${b.file.split("/").pop()}${b.line ? `:${b.line}` : ""}` : "config"}</span>
        {st.target != null && !cleared && <span className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-white px-1.5 font-mono text-[10px] font-bold">Q{st.target}</span>}
        {cleared && <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full border-2 border-ink bg-signal"><Check className="h-3.5 w-3.5" /></span>}
        {dead && <Ban className="absolute right-2 top-2 h-4 w-4 text-ink/60" />}
      </button>
      {flow && <Flow dir={flow} />}
    </div>
  );
}

export function VivaMap({ blocks, state, onPick }) {
  const cols = useCols();
  const rows = [];
  for (let i = 0; i < blocks.length; i += cols) rows.push(blocks.slice(i, i + cols));
  return (
    <div data-testid="viva-map" className="space-y-9 pb-3 pr-1">
      {rows.map((row, r) => {
        const rev = r % 2 === 1;
        return (
          <div key={r} className="grid gap-x-9" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {row.map((b, i) => {
              const last = r === rows.length - 1 && i === row.length - 1;
              const edge = i === row.length - 1 && r < rows.length - 1;
              const flow = last ? null : edge ? "down" : rev ? "left" : "right";
              return (
                <div key={b.id} style={{ gridColumn: rev ? cols - i : i + 1, gridRow: 1 }}>
                  <Tile b={b} st={state(b.id)} flow={flow} onPick={onPick} />
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
