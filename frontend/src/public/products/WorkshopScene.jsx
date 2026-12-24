/** Products page header: raw parts go through the workshop and come out as a finished, checked product.
    Decorative; loops are CSS (index.css) and the base styles are the finished picture. */
export default function WorkshopScene() {
  return (
    <svg viewBox="0 0 250 260" className="h-auto w-full" aria-hidden>
      <g className="shop-raw">
        <rect x="14" y="176" width="22" height="22" rx="5" fill="#f59e0b" /><rect x="38" y="176" width="22" height="22" rx="5" fill="#9cc4f7" /><rect x="26" y="152" width="22" height="22" rx="5" fill="#6366f1" />
      </g>
      <g className="shop-done">
        <path d="M188 158h50v32a8 8 0 0 1-8 8h-34a8 8 0 0 1-8-8z" fill="#1e82e8" /><rect x="184" y="146" width="58" height="16" rx="5" fill="#02a1f2" /><rect x="208" y="146" width="10" height="52" fill="#fff" opacity="0.85" />
        <g className="shop-tick"><circle cx="213" cy="126" r="15" fill="#10b981" /><path d="m206 126 5 6 10-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>
      </g>
      <g className="shop-machine">
        {[0, 1, 2].map((i) => <circle key={i} cx={104 + i * 6} cy={50 - i * 4} r={7 + i * 2} fill="#9cc4f7" className="shop-puff" style={{ animationDelay: `${i * -0.8}s` }} />)}
        <rect x="94" y="58" width="22" height="32" rx="5" fill="#162278" />
        <rect x="74" y="84" width="102" height="114" rx="16" fill="#1e6fe0" /><path d="M74 174h102v8a16 16 0 0 1-16 16H90a16 16 0 0 1-16-16z" fill="#162278" />
        <circle cx="125" cy="130" r="32" fill="#fff" />
        <g className="shop-gear"><circle cx="125" cy="130" r="17" fill="none" stroke="#6366f1" strokeWidth="9" /><circle cx="125" cy="130" r="23" fill="none" stroke="#6366f1" strokeWidth="7" strokeDasharray="9.03 9.03" /></g>
        {["#10b981", "#ffc94d", "#ff9b7a"].map((c, i) => <circle key={c} cx={110 + i * 15} cy="186" r="4" fill={c} className="soft-blink" style={{ animationDelay: `${i * 0.35}s` }} />)}
      </g>
      <rect x="4" y="200" width="242" height="22" rx="11" fill="#162278" />
      <path d="M16 211h220" className="flow-dash" style={{ stroke: "#9cc4f7" }} transform="rotate(180 126 211)" />
      <path d="M44 222v26M206 222v26" stroke="#8fa3c4" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}
