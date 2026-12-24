import { useRef } from "react";
import { useInView } from "framer-motion";
import { cn } from "../../lib/utils";
import { FILLS } from "../services/scenes";

/* Decorative scenes for the Blog page. Loops are CSS (index.css), so the site-wide reduced-motion
   rule stops them; base styles are the finished picture. */

const LINES = [96, 118, 82, 110, 64];

/** Page header: a typewriter writes a page line by line, then hands it over. */
export function TypewriterScene() {
  return (
    <svg viewBox="0 0 250 260" className="h-auto w-full" aria-hidden>
      <svg x="0" y="0" width="250" height="142" viewBox="0 0 250 142">
        <g className="blog-paper">
          <rect x="52" y="14" width="146" height="190" rx="8" fill="#fff" stroke="#c9d9f2" strokeWidth="2" />
          <rect x="66" y="28" width="58" height="9" rx="4.5" fill="#1e82e8" />
          {LINES.map((w, i) => <rect key={i} x="66" y={50 + i * 18} width={w} height="7" rx="3.5" fill={["#9cc4f7", "#c3cbd8", "#f5b84a", "#c3cbd8", "#a5a7f7"][i]} />)}
        </g>
        {/* hides the line at the roller, then slides away as it is typed */}
        <rect x="64" y="119" width="124" height="13" fill="#fff" className="blog-cover" />
        <rect x="62" y="114" width="5" height="22" rx="2.5" fill="#f59e0b" className="blog-head" />
      </svg>
      <rect x="28" y="136" width="194" height="16" rx="8" fill="#162278" />
      <circle cx="24" cy="144" r="11" fill="#6366f1" /><circle cx="226" cy="144" r="11" fill="#6366f1" />
      <path d="M46 152h158l24 84a12 12 0 0 1-12 14H34a12 12 0 0 1-12-14z" fill="#1e82e8" />
      <path d="M22 236a12 12 0 0 0 12 14h182a12 12 0 0 0 12-14z" fill="#1560b5" />
      {[7, 8, 7].map((n, r) => Array.from({ length: n }, (_, i) => (
        <circle key={`${r}${i}`} cx={125 + (i - (n - 1) / 2) * 19} cy={172 + r * 20} r="7" fill="#fff" className="blog-key" style={{ animationDelay: `${((i * 5 + r * 3) % 11) * -0.29}s` }} />
      )))}
      <rect x="82" y="228" width="86" height="11" rx="5.5" fill="#fff" className="blog-key" />
    </svg>
  );
}

/** A finished post goes into an envelope and off to a reader. Pauses while off screen. */
export function LetterPanel({ className }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  return (
    <div ref={ref} aria-hidden className={cn("force-dark relative overflow-hidden rounded-2xl", !inView && "scene-paused", className)} style={{ background: FILLS[0] }}>
      <div className="drift absolute -right-10 -top-16 h-52 w-52 rounded-full bg-white/15 blur-2xl" />
      <svg viewBox="0 0 240 160" className="relative h-full w-full">
        {[[18, 40, 26], [196, 30, 20], [204, 118, 24], [26, 122, 18]].map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height="3" rx="1.5" fill="#fff" className="blog-wind" style={{ animationDelay: `${i * -0.7}s` }} />)}
        <ellipse cx="120" cy="146" rx="46" ry="4" fill="#0b1550" opacity="0.35" className="blog-shadow" />
        <g className="blog-mail">
          <path d="M68 76 113 40q7-6 14 0l45 36z" fill="#9cc4f7" className="blog-flap-open" />
          <rect x="68" y="72" width="104" height="62" rx="8" fill="#9cc4f7" />
          <g className="blog-page">
            <rect x="80" y="44" width="80" height="58" rx="6" fill="#fff" />
            <rect x="89" y="53" width="62" height="16" rx="4" fill="#ffc94d" />
            {[50, 62, 40].map((w, i) => <rect key={i} x="89" y={75 + i * 8} width={w} height="4" rx="2" fill="#c9d9f2" />)}
          </g>
          <path d="M68 78l52 34 52-34v48a8 8 0 0 1-8 8H76a8 8 0 0 1-8-8z" fill="#e8f0fd" />
          <path d="M70 132l40-32M170 132l-40-32" stroke="#c3d6f3" strokeWidth="2.5" strokeLinecap="round" />
          <g className="blog-flap-shut"><path d="M68 76q0-4 4-4h96q4 0 4 4l-45 33q-7 5-14 0z" fill="#fff" stroke="#c3d6f3" strokeWidth="2" /><circle cx="120" cy="106" r="9" fill="#ff9b7a" /></g>
        </g>
      </svg>
    </div>
  );
}
