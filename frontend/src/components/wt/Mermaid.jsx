import { useEffect, useRef, useState } from "react";

let seq = 0;

export default function Mermaid({ chart }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    (async () => {
      try {
        const mod = await import("mermaid");
        const mermaid = mod.default;
        mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: "base", themeVariables: { primaryColor: "#FFF3B0", primaryBorderColor: "#121212", primaryTextColor: "#121212", lineColor: "#121212", fontFamily: "inherit" } });
        const { svg } = await mermaid.render(`wt-mmd-${++seq}`, chart);
        if (live && ref.current) ref.current.innerHTML = svg;
      } catch { if (live) setFailed(true); }
    })();
    return () => { live = false; };
  }, [chart]);
  if (failed) return <pre data-testid="lesson-diagram-fallback" className="overflow-x-auto rounded-xl bg-navy-50 p-4 font-mono text-xs">{chart}</pre>;
  return <div data-testid="lesson-diagram" ref={ref} className="flex justify-center overflow-x-auto [&_svg]:h-auto [&_svg]:max-w-full" />;
}
