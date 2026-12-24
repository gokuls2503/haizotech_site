import { useRef } from "react";
import { useInView } from "framer-motion";
import { cn } from "../lib/utils";

const PANEL = "var(--color-panel)", LINE = "var(--color-line-strong)";
const Bar = (p) => <rect height="6" rx="3" fill="#94a3b8" fillOpacity=".35" {...p} />;

/** What someone types into a form flies into the shield, and the padlock shuts behind it. */
function Privacy() {
  const chips = [
    ["#8b5cf6", <><circle cy="-4" r="4" /><path d="M-7 8a7 7 0 0 1 14 0" /></>],
    ["#02a1f2", <><rect x="-8" y="-6" width="16" height="12" rx="2" /><path d="M-8-4 0 2l8-6" /></>],
    ["#10b981", <path key="p" d="M-6-7h4l2 5-3 2a10 10 0 0 0 4 4l2-3 5 2v4C-1 9-8 0-6-7z" />],
  ];
  const shield = "M0-84 66-58V2c0 46-30 74-66 90C-36 76-66 48-66 2v-60z";
  return (
    <>
      <g className="legal-form">
        <rect x="14" y="44" width="134" height="192" rx="16" fill={PANEL} stroke={LINE} />
        <Bar x="32" y="62" width="58" height="8" rx="4" fillOpacity=".6" />
        {chips.map(([c], i) => (
          <g key={c} transform={`translate(0 ${88 + i * 40})`}>
            <rect x="30" width="102" height="30" rx="8" fill={c} fillOpacity=".08" stroke={c} strokeOpacity=".3" />
            <g className="legal-type" style={{ animationDelay: `${i * 0.6}s` }}><Bar x="62" y="12" width={[56, 44, 50][i]} /></g>
          </g>
        ))}
        <rect x="30" y="210" width="44" height="12" rx="6" fill="#1e82e8" />
      </g>
      <g transform="translate(262 140)">
        <circle r="106" fill="none" stroke="#02a1f2" strokeOpacity=".35" strokeDasharray="3 11" strokeLinecap="round" strokeWidth="2" className="legal-orbit" />
        <path d={shield} fill="none" stroke="#02a1f2" strokeWidth="3" className="legal-ring" />
        <g className="legal-shield">
          <path d={shield} fill="url(#legal-blue)" />
          <path d="M0-84v176c-36-16-66-44-66-90v-60z" fill="#fff" fillOpacity=".1" />
          <path d="M-16 2v-16a16 16 0 0 1 32 0V2" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" className="legal-shackle" />
          <rect x="-30" y="0" width="60" height="44" rx="11" fill="#fff" />
          <g className="lock-blink" fill="#0f2f7a"><circle cx="-10" cy="18" r="3.6" /><circle cx="10" cy="18" r="3.6" /></g>
          <path d="M-7 28q7 7 14 0" fill="none" stroke="#0f2f7a" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
      {chips.map(([c, icon], i) => (
        <g key={c} transform={`translate(46 ${103 + i * 40})`}>
          <g className="legal-chip" style={{ "--dy": `${37 - i * 40}px`, animationDelay: `${i * 0.6}s` }}>
            <circle r="13" fill={c} /><g fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" transform="scale(.82)">{icon}</g>
          </g>
        </g>
      ))}
    </>
  );
}

/** A contract is signed, then stamped. */
function Terms() {
  return (
    <>
      <rect x="92" y="30" width="170" height="220" rx="16" fill={PANEL} stroke={LINE} transform="rotate(-6 177 140)" opacity=".6" />
      <rect x="92" y="26" width="170" height="226" rx="16" fill={PANEL} stroke={LINE} />
      <rect x="112" y="46" width="30" height="30" rx="9" fill="url(#legal-blue)" /><path d="m120 61 5 5 9-10" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <Bar x="152" y="50" width="72" height="8" rx="4" fillOpacity=".6" /><Bar x="152" y="66" width="46" />
      {[128, 114, 122, 88].map((w, i) => <g key={i} className="legal-line" style={{ animationDelay: `${i * 0.12}s` }}><Bar x="112" y={96 + i * 16} width={w} /></g>)}
      <path d="M112 214h76" stroke={LINE} strokeWidth="2" strokeDasharray="4 4" />
      <path d="M116 206c6-22 14-26 12-8s8 6 12-4 8-2 6 6 10 4 14-6 6 10 22 2" pathLength="1" strokeDasharray="1" fill="none" stroke="#1e82e8" strokeWidth="3.5" strokeLinecap="round" className="legal-sign" />
      <g transform="translate(182 196)"><g className="legal-pen"><path d="m0 0 6-16L42-52l10 10L16-6z" fill="#f59e0b" /><path d="m0 0 6-16 10 10z" fill="#fde8c0" /><path d="m36-46 10 10" stroke="#fff" strokeWidth="3" strokeOpacity=".7" /></g></g>
      <g transform="translate(258 214)">
        <circle r="34" fill="none" stroke="#10b981" strokeWidth="3" className="legal-ring" />
        <g className="legal-stamp">
          {[...Array(12)].map((_, i) => <circle key={i} cy="-32" r="7" fill="#10b981" transform={`rotate(${i * 30})`} />)}
          <circle r="32" fill="#10b981" /><circle r="25" fill="none" stroke="#fff" strokeOpacity=".5" strokeDasharray="3 4" strokeWidth="1.5" />
          <path d="m-11 0 8 9L12-9" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </g>
    </>
  );
}

export default function LegalScene({ kind, className }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  return (
    <svg ref={ref} aria-hidden viewBox="0 0 380 280" className={cn("overflow-visible", !inView && "scene-paused", className)}>
      <defs><linearGradient id="legal-blue" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#02a1f2" /><stop offset="1" stopColor="#1546b8" /></linearGradient></defs>
      {kind === "terms" ? <Terms /> : <Privacy />}
    </svg>
  );
}
