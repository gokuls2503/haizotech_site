import { useRef } from "react";
import { useInView } from "framer-motion";
import { Cloud, Database, Laptop, Smartphone } from "lucide-react";
import { Icon } from "../../lib/icons";
import { cn } from "../../lib/utils";

/* Decorative scenes for the Services & Solutions page, all on a 240x160 canvas. Loops are CSS
   (index.css), so the site-wide reduced-motion rule stops them; base styles are the finished picture. */

export const FILLS = [
  "linear-gradient(135deg, #1e6fe0, #162278)",
  "linear-gradient(135deg, #5b54ea, #2b2a8c)",
  "linear-gradient(135deg, #0a7fbd, #123a7a)",
  "linear-gradient(135deg, #0f8276, #0f3f63)",
];

const delay = (s) => ({ animationDelay: `${s}s` });
const TICK = { fill: "none", stroke: "#fff", strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" };

/** Code types itself in and turns into working modules. */
function BuildScene() {
  const code = [[0, 46, "#1e82e8"], [10, 62, "#9cc4f7"], [10, 40, "#f59e0b"], [20, 54, "#9cc4f7"], [10, 34, "#6366f1"], [0, 26, "#1e82e8"]];
  return (
    <>
      <rect x="22" y="22" width="122" height="116" rx="12" fill="#fff" />
      {["#ff9b7a", "#ffc94d", "#9be7d8"].map((c, i) => <circle key={c} cx={36 + i * 11} cy="36" r="3.5" fill={c} />)}
      {code.map(([x, w, c], i) => <rect key={i} className="svc-type" style={delay(i * 0.4)} x={36 + x} y={52 + i * 13} width={w} height="6" rx="3" fill={c} />)}
      <path d="M150 80h14" className="flow-dash" />
      {["#ffc94d", "#9be7d8", "#fff"].map((c, i) => (
        <rect key={c} className="svc-drop" style={delay(1 + i * 0.7)} x="174" y={102 - i * 34} width="44" height="30" rx="8" fill={c} />
      ))}
    </>
  );
}

function Feed({ x, w }) {
  return [0, 1, 2, 3].map((i) => (
    <g key={i} transform={`translate(${x} ${44 + i * 34})`}>
      <rect width={w} height="28" rx="6" fill={["#1e82e8", "#6366f1", "#f59e0b", "#10b981"][i]} opacity="0.9" />
      <rect x="6" y="8" width={w * 0.5} height="4" rx="2" fill="#fff" /><rect x="6" y="16" width={w * 0.32} height="4" rx="2" fill="#fff" opacity="0.7" />
    </g>
  ));
}

/** The same app scrolling in step on a browser and a phone. */
function ScreensScene() {
  return (
    <>
      <svg x="20" y="20" width="160" height="112" viewBox="20 20 160 112">
        <rect x="20" y="20" width="160" height="112" rx="12" fill="#fff" />
        <g className="svc-scroll"><Feed x={32} w={136} /></g>
        <path d="M20 40V32a12 12 0 0 1 12-12h136a12 12 0 0 1 12 12v8z" fill="#dbe8fb" />
        {[0, 1, 2].map((i) => <circle key={i} cx={34 + i * 11} cy="30" r="3.5" fill="#8fb2e6" />)}
      </svg>
      <rect x="152" y="44" width="68" height="104" rx="14" fill="#162278" />
      <svg x="157" y="49" width="58" height="94" viewBox="157 40 58 94">
        <rect x="157" y="40" width="58" height="94" rx="9" fill="#fff" />
        <g className="svc-scroll"><Feed x={162} w={48} /></g>
      </svg>
      <rect x="177" y="53" width="18" height="4" rx="2" fill="#162278" />
    </>
  );
}

const LAYERS = [[40, [44, 80, 116]], [106, [28, 62, 98, 132]], [168, [56, 104]]];
const WIRES = LAYERS.slice(0, -1).flatMap(([x, ys], l) => ys.flatMap((y, a) => LAYERS[l + 1][1].map((y2, b) => ({ d: `M${x} ${y}L${LAYERS[l + 1][0]} ${y2}`, l, lit: (a + b) % 2 === 0, n: a + b }))));

/** Signals run through a small network and come out as an answer. */
function AiScene() {
  return (
    <>
      {WIRES.map((w, i) => <path key={i} d={w.d} stroke="#fff" strokeOpacity="0.25" strokeWidth="1.5" />)}
      {WIRES.filter((w) => w.lit).map((w, i) => <path key={i} d={w.d} pathLength="1" className="svc-signal" style={delay(w.l * 0.75 + w.n * 0.12)} />)}
      {LAYERS.map(([x, ys], l) => ys.map((y) => <circle key={`${l}${y}`} cx={x} cy={y} r="9" className="svc-node" style={delay(l * 0.75)} fill={["#9cc4f7", "#fff", "#ffc94d"][l]} />))}
      <path d="M168 56 208 80M168 104l40-24" stroke="#fff" strokeOpacity="0.25" strokeWidth="1.5" />
      <g className="svc-node" style={delay(2.1)}><circle cx="208" cy="80" r="17" fill="#10b981" /><path d="m200 80 6 6 11-12" {...TICK} /></g>
    </>
  );
}

/** Devices, data and cloud, all served from one rack. */
function NetworkScene() {
  const nodes = [[38, 36, Laptop], [38, 124, Smartphone], [202, 36, Cloud], [202, 124, Database]];
  return (
    <>
      {nodes.map(([x, y], i) => <path key={i} d={`M${x} ${y}L120 80`} className={cn("flow-dash", i % 2 && "flow-dash-back")} />)}
      <circle cx="120" cy="80" r="46" fill="#fff" className="soft-pulse" />
      {nodes.map(([x, y, I], i) => (
        <g key={i} className="soft-bob" style={delay(i * -0.9)}>
          <circle cx={x} cy={y} r="21" fill="#fff" /><I x={x - 11} y={y - 11} width="22" height="22" color="#1e6fe0" />
        </g>
      ))}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(90 ${44 + i * 25})`}>
          <rect width="60" height="21" rx="6" fill="#fff" />
          <circle cx="12" cy="10.5" r="3.5" fill="#10b981" className="soft-blink" style={delay(i * 0.4)} />
          <rect x="22" y="8" width="28" height="5" rx="2.5" fill="#9cc4f7" className="load-bar" style={delay(i * -1.1)} />
        </g>
      ))}
    </>
  );
}

const CLOUD = "M78 92a24 24 0 0 1 2-48 34 34 0 0 1 64-7 28 28 0 0 1 18 55z";

/** Containers lifting off into the cloud. */
function DeployScene() {
  return (
    <>
      {["#ffc94d", "#9be7d8", "#c9c5ff"].map((c, i) => <rect key={c} className="svc-lift" style={delay(i * 0.9)} x={82 + i * 28} y="118" width="20" height="20" rx="5" fill={c} />)}
      <g className="soft-bob"><path d={CLOUD} fill="#fff" /><path d="M120 80V54m-11 11 11-11 11 11" {...TICK} stroke="#1e6fe0" /></g>
      <rect x="60" y="143" width="120" height="5" rx="2.5" fill="#fff" opacity="0.5" />
    </>
  );
}

/** Bars grow and the trend is drawn over them. */
function ChartScene() {
  return (
    <>
      {[34, 52, 44, 72, 92].map((h, i) => <rect key={i} className="svc-grow" style={delay(i * 0.18)} x={48 + i * 31} y={136 - h} width="20" height={h} rx="5" fill={i === 4 ? "#ffc94d" : "#fff"} opacity={i === 4 ? 1 : 0.55} />)}
      <path d="M40 141h160" stroke="#fff" strokeOpacity="0.5" strokeWidth="4" strokeLinecap="round" />
      <path d="M58 88 89 70l31 8 31-32 31-20" pathLength="1" className="svc-draw" {...TICK} />
    </>
  );
}

/** Attacks fly in and stop at the shield. */
function ShieldScene() {
  return (
    <>
      <circle cx="120" cy="80" r="52" fill="#fff" className="soft-pulse" />
      {[[24, 30, 62, 32], [216, 40, -62, 26], [30, 132, 58, -34], [212, 128, -58, -30]].map(([x, y, tx, ty], i) => (
        <circle key={i} cx={x} cy={y} r="6" fill="#ff9b7a" className="threat" style={{ "--tx": `${tx}px`, "--ty": `${ty}px`, ...delay(i * 0.65) }} />
      ))}
      <path d="M120 26c14 11 27 15 40 16v34c0 28-17 46-40 58-23-12-40-30-40-58V42c13-1 26-5 40-16z" fill="#fff" />
      <path d="m102 80 13 13 24-27" {...TICK} stroke="#10b981" strokeWidth="9" pathLength="1" className="svc-draw" />
    </>
  );
}

/** Two systems plug into each other and start talking. */
function PlugScene() {
  return (
    <>
      <path d="M94 80h52" className="flow-dash" />
      <g className="svc-plug" style={{ "--dx": "-20px" }}>
        <rect x="30" y="48" width="64" height="64" rx="14" fill="#fff" /><rect x="94" y="64" width="22" height="32" rx="6" fill="#ffc94d" />
        {[0, 1, 2].map((i) => <rect key={i} x="43" y={64 + i * 13} width={[38, 28, 34][i]} height="6" rx="3" fill="#9cc4f7" />)}
      </g>
      <g className="svc-plug" style={{ "--dx": "20px" }}>
        <rect x="146" y="48" width="64" height="64" rx="14" fill="#fff" /><rect x="116" y="58" width="30" height="44" rx="8" fill="#9be7d8" />
        <circle cx="178" cy="80" r="15" fill="none" stroke="#6366f1" strokeWidth="7" strokeDasharray="70 25" className="svc-spin" />
      </g>
      {[[116, 44, 116, 30], [102, 48, 93, 36], [130, 48, 139, 36]].map(([a, b, c, d], i) => <path key={i} d={`M${a} ${b}L${c} ${d}`} {...TICK} className="svc-spark" />)}
    </>
  );
}

/** A rocket on its way up. */
function RocketScene() {
  return (
    <>
      {[[40, 20], [70, 84], [176, 40], [206, 96], [56, 126], [190, 10]].map(([x, y], i) => <rect key={i} x={x} y={y} width="3" height={i % 2 ? 22 : 14} rx="1.5" fill="#fff" className="svc-fall" style={delay(i * -0.37)} />)}
      <g className="svc-hover">
        <path d="M106 104h28l-6 18-8 22-8-22z" fill="#ffc94d" className="svc-flame" /><path d="M112 104h16l-8 24z" fill="#ff9b7a" className="svc-flame" style={delay(-0.15)} />
        <path d="M98 74 78 100v14l22-12zM142 74l20 26v14l-22-12z" fill="#c9c5ff" />
        <path d="M120 14c20 18 26 40 24 64l-6 28h-36l-6-28c-2-24 4-46 24-64z" fill="#fff" />
        <circle cx="120" cy="60" r="11" fill="#1e82e8" stroke="#162278" strokeWidth="4" />
      </g>
    </>
  );
}

/** An old building, modernised one room at a time. */
function ModerniseScene() {
  return (
    <>
      <rect x="66" y="18" width="108" height="124" rx="12" fill="#fff" />
      {Array.from({ length: 9 }, (_, i) => {
        const at = { x: 78 + (i % 3) * 30, y: 30 + Math.floor(i / 3) * 34, width: 24, height: 27, rx: 5 };
        return <g key={i}><rect {...at} fill="#c3cbd8" /><rect {...at} fill={["#1e82e8", "#6366f1", "#f59e0b", "#10b981"][(i * 3 + Math.floor(i / 3)) % 4]} className="svc-swap" style={delay(i * 0.35)} /></g>;
      })}
      <path d="M40 142h160" {...TICK} strokeOpacity="0.6" />
    </>
  );
}

/** Measured accuracy: the needle has to reach the green before it ships. */
function GaugeScene() {
  const arc = "M54 116a66 66 0 0 1 132 0";
  return (
    <>
      <path d={arc} fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="16" strokeLinecap="round" />
      <path d={arc} pathLength="1" fill="none" stroke="#9be7d8" strokeWidth="16" strokeLinecap="round" className="svc-gauge" />
      <g className="svc-needle"><path d="M115 116 120 64l5 52z" fill="#fff" /></g>
      <circle cx="120" cy="116" r="11" fill="#fff" />
      {[[40, 38], [200, 30], [214, 74]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 11}q2 9 11 11-9 2-11 11-2-9-11-11 9-2 11-11z`} fill="#ffc94d" className="svc-node" style={delay(i * 0.6)} />)}
    </>
  );
}

/** Servers under watch, with a steady heartbeat. */
function MonitorScene() {
  const beat = "M44 78h30l9-22 14 44 12-34 7 12h80";
  return (
    <>
      <rect x="30" y="20" width="180" height="104" rx="14" fill="#fff" />
      <path d={beat} fill="none" stroke="#dbe8fb" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={beat} pathLength="1" fill="none" stroke="#10b981" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="svc-beat" />
      {[0, 1, 2].map((i) => <circle key={i} cx={46 + i * 13} cy="36" r="4" fill="#10b981" className="soft-blink" style={delay(i * 0.3)} />)}
      <path d="M108 124h24v14h-24z" fill="#c9d9f2" /><rect x="86" y="136" width="68" height="8" rx="4" fill="#fff" />
    </>
  );
}

// The icon chosen in the admin picks the scene; any other icon gets the plain animated icon.
const SCENES = {
  "code-xml": BuildScene, smartphone: ScreensScene, "brain-circuit": AiScene, network: NetworkScene,
  "cloud-cog": DeployScene, "chart-no-axes-combined": ChartScene, "shield-check": ShieldScene, workflow: PlugScene,
  rocket: RocketScene, building: ModerniseScene, sparkles: GaugeScene, cloud: MonitorScene,
};

/** Coloured panel with the scene for `icon`. Loops pause while it is off screen. */
export function ScenePanel({ icon, i = 0, className }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  const Scene = SCENES[icon];
  return (
    <div ref={ref} aria-hidden className={cn("force-dark relative grid place-items-center overflow-hidden rounded-2xl", !inView && "scene-paused", className)} style={{ background: FILLS[i % FILLS.length] }}>
      <div className="drift absolute -right-10 -top-16 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
      {Scene
        ? <svg viewBox="0 0 240 160" className="relative h-full w-full p-3 transition-transform duration-500 group-hover:scale-105"><Scene /></svg>
        : (
          <div className="relative grid h-24 w-24 place-items-center">
            <span className="absolute inset-0 rounded-full bg-white/40 soft-pulse" /><span className="absolute inset-2 rounded-full bg-white/15" />
            <span className="soft-bob"><Icon name={icon} className="h-10 w-10 text-white" /></span>
          </div>
        )}
    </div>
  );
}

/** Page header: every core service wired to one team. */
export function HubScene({ services }) {
  const shown = services.slice(0, 6);
  const at = shown.map((_, i) => {
    const a = (i / shown.length) * Math.PI * 2 - Math.PI * 0.75;
    return [125 + 92 * Math.cos(a), 125 + 92 * Math.sin(a)];
  });
  return (
    <div aria-hidden className="relative h-[250px] w-[250px]">
      <svg viewBox="0 0 250 250" className="absolute inset-0">
        <circle cx="125" cy="125" r="92" fill="none" stroke="#1e82e8" strokeOpacity="0.25" strokeWidth="2" strokeDasharray="4 8" />
        <circle cx="125" cy="125" r="44" fill="#1e82e8" className="soft-pulse" />
        {at.map(([x, y], i) => <path key={i} d={`M${x} ${y}L125 125`} className="flow-dash" style={{ stroke: "#1e82e8" }} />)}
      </svg>
      <div className="absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fff] shadow-xl shadow-brand/30"><img src="/logo.svg" alt="" className="h-10 w-auto" /></div>
      {shown.map((s, i) => (
        <div key={s.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: at[i][0], top: at[i][1] }}>
          <div className="soft-bob" style={delay(i * -0.9)}>
            <div className="svc-pop grid h-14 w-14 place-items-center rounded-2xl text-on-accent shadow-lg" style={{ background: FILLS[i % FILLS.length], ...delay(0.2 + i * 0.15) }}><Icon name={s.icon} className="h-6 w-6" /></div>
          </div>
        </div>
      ))}
    </div>
  );
}
