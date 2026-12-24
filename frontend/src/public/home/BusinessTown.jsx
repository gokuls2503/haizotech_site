import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Hotel, HeartPulse, Landmark, Truck } from "lucide-react";
import { Tilt } from "../../components/motion";
import { useSection } from "../../lib/content";
import { useAutoCycle } from "../../lib/useAutoCycle";
import { cn } from "../../lib/utils";

/* A small isometric town: the businesses we build for, wired to a HaizoTech hub.
   Everything is placed on a 10 x 10 ground grid; `at` projects grid units to SVG units.
   Colours are the --town-* variables in index.css, so both themes share one drawing. */
const U = 30;
const at = (x, y, z = 0) => [(x - y) * 0.866 * U, (x + y) * 0.5 * U - z * U];
const pts = (...list) => list.map((p) => at(...p).map((n) => n.toFixed(1)).join(",")).join(" ");

const SHADE = { left: 0.08, right: 0.24 };

/** One flat face, optionally shaded so the light reads as coming from the left. */
function Face({ p, c, shade = 0 }) {
  return (
    <>
      <polygon points={pts(...p)} fill={c} />
      {shade > 0 && <polygon points={pts(...p)} fill="var(--town-shade)" opacity={shade} />}
    </>
  );
}

function Box({ x, y, z = 0, w, d, h, c = "var(--town-wall)", top = c }) {
  const X = x + w, Y = y + d, Z = z + h;
  return (
    <>
      <Face c={c} shade={SHADE.left} p={[[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]]} />
      <Face c={c} shade={SHADE.right} p={[[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]]} />
      <Face c={top} p={[[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]]} />
    </>
  );
}

/** Pitched roof whose ridge runs front to back. */
function Gable({ x, y, z, w, d, h, c, front = "var(--town-wall)" }) {
  const X = x + w, Y = y + d, m = x + w / 2;
  return (
    <>
      <Face c={c} p={[[x, y, z], [m, y, z + h], [m, Y, z + h], [x, Y, z]]} />
      <Face c={c} shade={0.16} p={[[X, y, z], [m, y, z + h], [m, Y, z + h], [X, Y, z]]} />
      <Face c={front} shade={SHADE.left} p={[[x, Y, z], [X, Y, z], [m, Y, z + h]]} />
    </>
  );
}

/** Rectangle on a left-facing (y = const) or right-facing (x = const) wall. */
function Panel({ side, on, a, b, z0, z1, c = "var(--town-window)", shade }) {
  const q = side === "left"
    ? [[a, on, z0], [b, on, z0], [b, on, z1], [a, on, z1]]
    : [[on, a, z0], [on, b, z0], [on, b, z1], [on, a, z1]];
  return <Face c={c} p={q} shade={shade ?? (side === "right" ? 0.12 : 0)} />;
}

function Windows({ side, on, a, b, z0, z1, cols, rows }) {
  const cw = (b - a) / cols, rh = (z1 - z0) / rows;
  return Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const dim = (c * 2 + r * 3) % 5 === 0;
    return <Panel key={i} side={side} on={on} a={a + cw * (c + 0.2)} b={a + cw * (c + 0.8)} z0={z0 + rh * (r + 0.2)} z1={z0 + rh * (r + 0.8)} c={dim ? "var(--town-window-dim)" : undefined} />;
  });
}

function Tree({ x, y, s = 1 }) {
  const [cx, cy] = at(x, y);
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      <ellipse cx="3" cy="1" rx="10" ry="4.5" fill="var(--town-shade)" opacity="0.16" />
      <rect x="-1.5" y="-9" width="3" height="10" rx="1" fill="var(--town-trunk)" />
      <circle cy="-17" r="10" fill="var(--town-leaf)" />
      <circle cx="-3" cy="-20" r="5.5" fill="#fff" opacity="0.18" />
    </g>
  );
}

function HotelBuilding({ c }) {
  return (
    <>
      <polygon points={pts([0.8, 3.1], [2.6, 3.1], [2.6, 3.7], [0.8, 3.7])} fill="var(--town-water)" />
      <Box x={0.8} y={0.8} w={2} d={2} h={4.2} />
      <Windows side="left" on={2.8} a={0.95} b={2.65} z0={0.9} z1={4} cols={3} rows={5} />
      <Windows side="right" on={2.8} a={0.95} b={2.65} z0={0.9} z1={4} cols={3} rows={5} />
      <Panel side="right" on={2.8} a={1.4} b={2.2} z0={0} z1={0.6} />
      <Box x={2.8} y={1.2} z={0.62} w={0.5} d={1.2} h={0.12} c={c} />
      <Box x={0.68} y={0.68} z={4.2} w={2.24} d={2.24} h={0.24} c={c} />
      <Box x={1.2} y={1.2} z={4.44} w={0.8} d={0.8} h={0.4} />
    </>
  );
}

function BankBuilding({ c }) {
  const cols = [0, 1, 2, 3];
  return (
    <>
      <Box x={6.4} y={0.9} w={2.8} d={2.6} h={0.18} />
      <Box x={6.6} y={1.1} z={0.18} w={2.4} d={2.2} h={0.18} />
      <Box x={6.8} y={1.2} z={0.36} w={2} d={1.7} h={1.5} c="var(--town-window-dim)" />
      {cols.map((i) => <Box key={`r${i}`} x={8.72} y={1.2 + i * 0.6} z={0.36} w={0.2} d={0.2} h={1.5} />)}
      {cols.map((i) => <Box key={`l${i}`} x={6.7 + i * 0.67} y={3} z={0.36} w={0.2} d={0.2} h={1.5} />)}
      <Box x={6.55} y={1.05} z={1.86} w={2.5} d={2.3} h={0.2} />
      <Gable x={6.55} y={1.05} z={2.06} w={2.5} d={2.3} h={0.8} c={c} />
      <circle cx={at(7.8, 3.35, 2.36)[0]} cy={at(7.8, 3.35, 2.36)[1]} r="5" fill={c} />
    </>
  );
}

function HospitalBuilding({ c }) {
  return (
    <>
      <Box x={0.9} y={6.5} w={1.3} d={2.5} h={2.9} />
      <Windows side="right" on={2.2} a={6.65} b={8.85} z0={1.7} z1={2.8} cols={4} rows={2} />
      <Panel side="left" on={9} a={1.4} b={1.7} z0={1.6} z1={2.6} c={c} />
      <Panel side="left" on={9} a={1.05} b={2.05} z0={1.95} z1={2.25} c={c} />
      <Box x={0.82} y={6.42} z={2.9} w={1.46} d={2.66} h={0.16} c={c} />
      <Box x={2.2} y={6.7} w={1.2} d={2.3} h={1.5} />
      <Windows side="left" on={9} a={2.3} b={3.3} z0={0.5} z1={1.4} cols={2} rows={1} />
      <Windows side="right" on={3.4} a={6.8} b={8.9} z0={0.6} z1={1.4} cols={4} rows={1} />
      <Panel side="left" on={9} a={1.15} b={1.95} z0={0} z1={0.75} />
    </>
  );
}

function WarehouseBuilding({ c }) {
  return (
    <>
      <Box x={6.5} y={6.4} w={2.7} d={2} h={1.2} />
      <Windows side="right" on={9.2} a={6.55} b={8.25} z0={0.55} z1={1.05} cols={4} rows={1} />
      {[6.7, 7.55, 8.4].map((x) => <Panel key={x} side="left" on={8.4} a={x} b={x + 0.6} z0={0} z1={0.8} c="var(--town-door)" />)}
      <Gable x={6.4} y={6.3} z={1.2} w={2.9} d={2.15} h={0.7} c={c} />
      {/* delivery truck */}
      <Box x={6.7} y={9} z={0.12} w={1.3} d={0.55} h={0.75} />
      <Panel side="left" on={9.55} a={6.7} b={8} z0={0.35} z1={0.5} c={c} />
      <Box x={8.05} y={9} z={0.12} w={0.42} d={0.55} h={0.52} c={c} />
      <Panel side="right" on={8.47} a={9.08} b={9.47} z0={0.36} z1={0.58} />
      {[6.95, 7.6, 8.25].map((x) => { const [cx, cy] = at(x, 9.56, 0.1); return <ellipse key={x} cx={cx} cy={cy} rx="3.4" ry="4" fill="var(--town-tyre)" />; })}
    </>
  );
}

const PLACES = [
  { id: "hotel", icon: Hotel, c: "#8b7cf6", Building: HotelBuilding, plot: [0.5, 0.5, 3.1, 3.4], pin: [1.6, 1.6, 5.8], wire: [[3.6, 1.8], [5, 1.8], [5, 3.9]] },
  { id: "bank", icon: Landmark, c: "#f5a524", Building: BankBuilding, plot: [6.2, 0.7, 3.2, 3], pin: [7.8, 2.2, 4.1], wire: [[7.8, 3.7], [7.8, 5], [6.1, 5]] },
  { id: "hospital", icon: HeartPulse, c: "#f2647a", Building: HospitalBuilding, plot: [0.6, 6.2, 3.1, 3.2], pin: [1.6, 7.7, 4.4], wire: [[2.2, 6.2], [2.2, 5], [3.9, 5]] },
  { id: "warehouse", icon: Truck, c: "#12b5a5", Building: WarehouseBuilding, plot: [6.2, 6.2, 3.3, 3.6], pin: [7.8, 7.3, 3.2], wire: [[6.2, 7.6], [5, 7.6], [5, 6.1]] },
];

function Hub() {
  const ring = (r, z) => Array.from({ length: 6 }, (_, i) => [5 + r * Math.cos((i * Math.PI) / 3 + 0.26), 5 + r * Math.sin((i * Math.PI) / 3 + 0.26), z]);
  const [cx, cy] = at(5, 5);
  return (
    <>
      <polygon points={pts(...ring(1.35, 0))} fill="var(--color-brand)" opacity="0.22" />
      <polygon points={pts(...ring(1, 0))} fill="var(--color-navy)" />
      <polygon points={pts(...ring(1, 0.22))} fill="var(--color-brand)" />
      <polygon points={pts(...ring(0.72, 0.22))} fill="#fff" opacity="0.25" />
      <g className="town-bob">
        <circle cx={cx} cy={cy - 47} r="33" fill="#fff" stroke="var(--color-brand)" strokeWidth="2.5" />
        <image href="/logo.svg" x={cx - 22} y={cy - 65} width="44" height="36" />
      </g>
    </>
  );
}

export default function BusinessTown() {
  const reduce = useReducedMotion();
  const { active, setActive, pick, pauseProps } = useAutoCycle(PLACES.length);
  const c = useSection("home", "hero");
  const places = PLACES.map((p) => ({ ...p, name: c[`${p.id}_name`], line: c[`${p.id}_line`] }));
  const cur = places[active];
  const pin = at(...cur.pin);
  const building = (i) => {
    const { id, c, Building } = PLACES[i];
    return (
      <motion.g key={id} initial={reduce ? false : { opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 + i * 0.13, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        onPointerEnter={() => setActive(i)} onClick={() => pick(i)} className="cursor-pointer">
        <Building c={c} />
      </motion.g>
    );
  };

  return (
    <div className="mx-auto w-full max-w-[600px]" {...pauseProps}>
      <Tilt max={4}>
        <svg viewBox="-272 -152 544 496" className="town block h-auto w-full" role="img"
          aria-label="Illustrated town with a hotel, a bank, a hospital and a warehouse, all connected to a HaizoTech hub">
          <polygon points={pts([0.5, 0.5, -1.3], [10, 0.5, -1.3], [10, 10, -1.3], [0.5, 10, -1.3])} fill="var(--town-shade)" opacity="0.1" />
          <Box x={0} y={0} z={-0.55} w={10} d={10} h={0.55} c="var(--town-edge)" top="var(--town-ground)" />
          <polygon points={pts([4.2, 0], [5.8, 0], [5.8, 10], [4.2, 10])} fill="var(--town-road)" />
          <polygon points={pts([0, 4.2], [10, 4.2], [10, 5.8], [0, 5.8])} fill="var(--town-road)" />

          {PLACES.map(({ id, c, plot: [x, y, w, d], wire }, i) => (
            <g key={id}>
              <polygon points={pts([x, y], [x + w, y], [x + w, y + d], [x, y + d])} fill={i === active ? c : "var(--town-plot)"}
                fillOpacity={i === active ? 0.38 : 1} stroke={c} strokeWidth="2" strokeOpacity={i === active ? 1 : 0} className="transition-all duration-500" />
              <polyline points={pts(...wire)} fill="none" stroke={c} strokeWidth={i === active ? 4 : 2.5} strokeLinecap="round" strokeLinejoin="round"
                strokeDasharray="1 9" opacity={i === active ? 1 : 0.55} className="town-flow" />
            </g>
          ))}

          {/* painted back to front */}
          <Tree x={3.9} y={0.5} s={0.8} /><Tree x={6} y={0.4} s={0.8} /><Tree x={0.4} y={3.95} s={0.8} />
          {building(0)}
          <Tree x={9.6} y={1.2} s={0.85} /><Tree x={0.4} y={6.1} s={0.8} />
          {building(1)}
          {building(2)}
          <Tree x={9.6} y={3.9} /><Tree x={3.9} y={6.2} s={0.8} />
          <Hub />
          {building(3)}
          <Tree x={3.9} y={9.5} /><Tree x={9.6} y={6.1} s={0.85} /><Tree x={9.6} y={9.5} /><Tree x={1} y={9.7} s={0.85} />

          <motion.g key={`pin-${cur.id}`} initial={reduce ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="pointer-events-none">
            <path d={`M${pin[0] - 7} ${pin[1] + 13}l7 10 7-10z`} fill={cur.c} />
            <circle cx={pin[0]} cy={pin[1]} r="17" fill={cur.c} stroke="#fff" strokeWidth="2" />
            <cur.icon x={pin[0] - 9} y={pin[1] - 9} width={18} height={18} color="#fff" />
          </motion.g>
        </svg>
      </Tilt>

      <div className="mt-3 grid h-12 place-items-center text-center sm:h-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={cur.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}
            className="text-base font-medium text-slate-300">{cur.line}</motion.p>
        </AnimatePresence>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {places.map(({ id, name, icon: I, c }, i) => (
          <button key={id} type="button" aria-pressed={i === active} onClick={() => pick(i)}
            className={cn("flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-2 text-sm font-medium transition",
              i === active ? "border-line-strong bg-panel text-white shadow-sm" : "border-transparent text-slate-400 hover:text-white")}>
            <I className="h-4 w-4 shrink-0" style={{ color: c }} /> <span className="truncate">{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
