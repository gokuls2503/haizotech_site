import { useState } from "react";
import { cn } from "../../lib/utils";

/* FlokWave: one phone hosts, the rest play in sync. Every equaliser runs the same CSS animation
   with the same delays, so the phones really do move together. */
const PHONES = [
  { x: 86, y: 127, tilt: -8 }, { x: 474, y: 127, tilt: 8 },
  { x: 100, y: 291, tilt: 7 }, { x: 460, y: 291, tilt: -7 },
];
const BARS = [0.55, 0.9, 0.7, 1, 0.6];

function Equaliser({ x, y, w, h, color, on = true }) {
  const step = w / BARS.length;
  return BARS.map((b, i) => (
    <rect key={i} x={x + i * step + step * 0.18} y={y + h * (1 - b)} width={step * 0.64} height={h * b} rx={step * 0.3} fill={color}
      className={on ? "flok-bar" : "flok-bar-off"} style={{ animationDelay: `${-i * 0.23}s` }} />
  ));
}

function Phone({ w, h, on = true, host = false }) {
  const accent = host ? "#ff8a3d" : "#0a84d6";
  return (
    <>
      <rect x={-w / 2 + 5} y={-h / 2 + 8} width={w} height={h} rx={w * 0.17} fill="#04245c" opacity="0.28" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={w * 0.17} fill="#0a1c44" />
      <rect x={-w / 2 + 4} y={-h / 2 + 4} width={w - 8} height={h - 8} rx={w * 0.13} fill={on ? "#fff" : "#9fb6d6"} className="transition-[fill] duration-300" />
      <rect x={-w * 0.14} y={-h / 2 + 9} width={w * 0.28} height="5" rx="2.5" fill="#0a1c44" />
      <Equaliser x={-w * 0.32} y={-h * 0.24} w={w * 0.64} h={h * 0.32} color={on ? accent : "#5f7ba3"} on={on} />
      <rect x={-w * 0.32} y={h * 0.19} width={w * 0.64} height="4" rx="2" fill="#0a1c44" opacity="0.16" />
      <rect x={-w * 0.32} y={h * 0.19} width={w * 0.64} height="4" rx="2" fill={on ? accent : "#5f7ba3"} className={on ? "flok-progress" : ""} opacity={on ? 1 : 0} />
      <circle cy={h * 0.33} r={w * 0.11} fill={on ? accent : "#5f7ba3"} />
      {on
        ? <path d={`M${-w * 0.03} ${h * 0.33 - w * 0.05}l${w * 0.08} ${w * 0.05}l${-w * 0.08} ${w * 0.05}z`} fill="#fff" />
        : <path d={`M${-w * 0.045} ${h * 0.33 - w * 0.045}l${w * 0.09} ${w * 0.09}m0 ${-w * 0.09}l${-w * 0.09} ${w * 0.09}`} stroke="#fff" strokeWidth="2" strokeLinecap="round" />}
    </>
  );
}

function Note({ x, y, delay }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path className="flok-note" style={{ animationDelay: `${delay}s` }} fill="#fff" d="M0 0v-19l14-4v18.500a5 4 0 1 1-3-3.700v-9l-8 2.300v14.600a5 4 0 1 1-3-3.700z" />
    </g>
  );
}

export default function FlokWaveScene({ interactive }) {
  const [muted, setMuted] = useState([]);
  const toggle = (i) => setMuted((m) => (m.includes(i) ? m.filter((n) => n !== i) : [...m, i]));
  return (
    <div className="absolute inset-0 bg-[linear-gradient(150deg,#19a9f5,#0b5fd0_60%,#0a3fa3)]">
      <svg viewBox="0 0 560 420" preserveAspectRatio="xMidYMid slice" className="h-full w-full"
        role={interactive ? "group" : "img"} aria-label="Phones around a host phone, all playing the same music in sync">
        {[95, 165, 235, 305].map((r) => <circle key={r} cx="280" cy="210" r={r} fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.5" />)}
        {[0, 1, 2].map((i) => <circle key={i} cx="280" cy="210" r="300" fill="none" stroke="#fff" strokeWidth="5" className="flok-ring" style={{ animationDelay: `${-i * 1.2}s` }} />)}
        {PHONES.map((p, i) => (
          <line key={i} x1="280" y1="210" x2={p.x} y2={p.y} stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 11"
            className="flok-link transition-opacity duration-300" opacity={muted.includes(i) ? 0.12 : 0.85} />
        ))}
        <Note x={222} y={104} delay={0} /><Note x={330} y={96} delay={-1.3} /><Note x={352} y={140} delay={-2.5} />

        <g transform="translate(280 210)"><g className="flok-beat"><Phone w={104} h={196} host /></g></g>
        {PHONES.map((p, i) => {
          const on = !muted.includes(i);
          const act = interactive && {
            role: "button", tabIndex: 0, "aria-pressed": on, "aria-label": `Phone ${i + 1}: ${on ? "playing" : "muted"}`,
            onClick: () => toggle(i),
            onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(i); } },
          };
          return (
            <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.tilt})`} {...act} className={cn(interactive && "cursor-pointer")}>
              <g className={on ? "flok-beat" : ""}><Phone w={68} h={124} on={on} /></g>
            </g>
          );
        })}
      </svg>
      {interactive && (
        <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#06285f]/70 px-3 py-1 text-xs font-medium text-on-accent">
          {muted.length ? `${PHONES.length + 1 - muted.length} of ${PHONES.length + 1} phones playing` : "Tap a phone to mute it"}
        </span>
      )}
    </div>
  );
}
