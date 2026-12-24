/* Small moving pictures over the industry photos, matched to the icon picked in the admin. Decorative, so no words or figures. */
const at = (s) => ({ animationDelay: `${s}s` });
const CYAN = "#35c8f5", AMBER = "#ffc94d", GREEN = "#34d399", SOFT = "rgb(255 255 255 / .22)";

const Pin = ({ x, y, fill }) => <g transform={`translate(${x} ${y})`}><circle r="9" fill={fill} className="soft-pulse" /><circle r="6" fill={fill} /><circle r="2.2" fill="#fff" /></g>;

/** A delivery following its route. */
const ROUTE = "M22 84C52 84 48 34 82 34s30 46 60 46 22-44 38-52";
const Route = () => (
  <>
    <path d="M10 58h60M60 104h70M110 20h40" stroke={SOFT} strokeWidth="3" />
    <path d={ROUTE} stroke="rgb(255 255 255 / .4)" strokeWidth="4" strokeDasharray="1 9" />
    <path d={ROUTE} pathLength="1" stroke={CYAN} strokeWidth="4" className="svc-draw" />
    <Pin x={22} y={84} fill={GREEN} /><Pin x={180} y={28} fill={AMBER} />
  </>
);

/** Racks with lights blinking and work passing through. */
const Servers = () => [0, 1, 2].map((i) => (
  <g key={i} transform={`translate(24 ${14 + i * 32})`}>
    <rect width="152" height="26" rx="7" fill={SOFT} />
    <circle cx="16" cy="13" r="4.5" fill={i === 1 ? AMBER : GREEN} className="soft-blink" style={at(i * 0.5)} />
    <circle cx="30" cy="13" r="4.5" fill={GREEN} className="soft-blink" style={at(0.9 + i * 0.4)} />
    <rect x="50" y="9.5" width={[86, 58, 74][i]} height="7" rx="3.5" fill={CYAN} className="svc-type" style={at(i * 0.5)} />
  </g>
));

/** A steady heartbeat. */
const BEAT = "M10 66h38l10-16 10 16h12l10-44 16 76 13-32h14l9-12 9 12h39";
const Heartbeat = () => (
  <>
    <path d="M10 30h180M10 66h180M10 102h180" stroke="rgb(255 255 255 / .12)" strokeWidth="2" />
    <path d={BEAT} stroke="rgb(255 255 255 / .25)" strokeWidth="4" />
    <path d={BEAT} pathLength="1" stroke="#ff7d8f" strokeWidth="5" className="svc-beat" />
  </>
);

/** Bars growing under a rising line. */
const Growth = () => (
  <>
    <path d="M18 104h164" stroke={SOFT} strokeWidth="3" />
    {[26, 38, 34, 52, 64].map((h, i) => <rect key={i} x={26 + i * 32} y={100 - h} width="20" height={h} rx="4" fill={i === 4 ? CYAN : "rgb(255 255 255 / .35)"} className="svc-grow" style={at(i * 0.14)} />)}
    <path d="m36 62 32-14 32 5 32-21 32-15" pathLength="1" stroke={AMBER} strokeWidth="4.5" className="svc-draw" />
  </>
);

/** Lessons being ticked off. */
const Lessons = () => [0, 1, 2].map((i) => (
  <g key={i} transform={`translate(22 ${26 + i * 34})`}>
    <circle cx="8" r="10" fill={SOFT} />
    <path d="m3.5 0 3.5 4 6-7" pathLength="1" stroke={GREEN} strokeWidth="3.5" className="svc-draw" style={at(i * 0.5)} />
    <rect x="30" y="-5" width="126" height="10" rx="5" fill={SOFT} />
    <rect x="30" y="-5" width={[126, 92, 58][i]} height="10" rx="5" fill={[GREEN, CYAN, AMBER][i]} className="svc-type" style={at(i * 0.5)} />
  </g>
));

/** A calendar filling with bookings. */
const Bookings = () => (
  <>
    <rect x="22" y="10" width="156" height="14" rx="5" fill={CYAN} />
    {Array.from({ length: 15 }, (_, i) => {
      const x = 22 + (i % 5) * 32, y = 32 + Math.floor(i / 5) * 27, order = [1, 7, 3, 12, 9, 5, 10].indexOf(i);
      return (
        <g key={i}>
          <rect x={x} y={y} width="28" height="22" rx="5" fill={SOFT} />
          {order >= 0 && <rect x={x} y={y} width="28" height="22" rx="5" fill={order % 3 ? CYAN : AMBER} className="svc-swap" style={at(order * 0.45)} />}
        </g>
      );
    })}
  </>
);

/** Anything else: parts passing messages. */
const Links = () => (
  <>
    {["M40 60 100 28", "M100 28 160 60", "M160 60 100 94", "M100 94 40 60"].map((d, i) => <g key={d}><path d={d} stroke={SOFT} strokeWidth="4" /><path d={d} pathLength="1" className="svc-signal" style={at(i * 0.75)} /></g>)}
    {[[40, 60], [100, 28], [160, 60], [100, 94]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="12" fill={i % 2 ? "#fff" : CYAN} className="svc-node" style={at(i * 0.75)} />)}
  </>
);

const SCENES = [
  [/truck|ship|plane|map|route|package/, Route], [/server|cloud|cpu|database|network/, Servers], [/heart|health|steth|activity|pill/, Heartbeat],
  [/landmark|bank|wallet|coin|chart|trending|credit/, Growth], [/grad|book|school|pencil/, Lessons], [/hotel|bed|calendar|utensils|building/, Bookings],
];

export default function IndustryScene({ icon }) {
  const Scene = SCENES.find(([re]) => re.test(icon || ""))?.[1] || Links;
  return <svg viewBox="0 0 200 116" className="block h-auto w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden><Scene /></svg>;
}
