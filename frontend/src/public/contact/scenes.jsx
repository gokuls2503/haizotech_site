/* Decorative scenes for the Contact page. Loops are CSS (index.css), so the site-wide reduced-motion
   rule stops them; base styles are the finished picture. */

/** Page header: a tangled problem comes in, someone thinks, and a straight answer goes back. */
export function TalkItOverScene() {
  return (
    <svg viewBox="0 0 250 260" className="h-auto w-full" aria-hidden>
      <g className="soft-bob">
        <path d="M34 14h140a18 18 0 0 1 18 18v64a18 18 0 0 1-18 18H74l-26 22v-22H34a18 18 0 0 1-18-18V32a18 18 0 0 1 18-18z" fill="#1e82e8" />
        <path d="M44 66c14-34 34-30 30-6s-30 20-20-2 44-28 46-2-28 26-22 2 40-32 48-6-22 28-20 6 26-26 40-6 8 24 20 10"
          pathLength="1" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="talk-tangle" />
      </g>
      <g className="soft-bob" style={{ animationDelay: "-1.8s" }}>
        <path d="M84 146h132a18 18 0 0 1 18 18v44a18 18 0 0 1-18 18h-10v22l-26-22H84a18 18 0 0 1-18-18v-44a18 18 0 0 1 18-18z" fill="#fff" stroke="#c9d9f2" strokeWidth="2" />
        <g className="talk-dots">{[0, 1, 2].map((i) => <circle key={i} cx={126 + i * 24} cy="186" r="7" fill="#6366f1" className="soft-blink" style={{ animationDelay: `${i * 0.25}s` }} />)}</g>
        <g className="talk-answer">
          <circle cx="98" cy="186" r="15" fill="#10b981" /><path d="m91 186 5 6 10-12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M126 178h88" pathLength="1" className="talk-line" stroke="#1e82e8" /><path d="M126 194h58" pathLength="1" className="talk-line" stroke="#9cc4f7" />
        </g>
      </g>
    </svg>
  );
}

/** Clock whose hands keep turning. */
export function ClockIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="10" /><path d="M12 12V6" className="clock-hand" /><path d="M12 12h4" className="clock-hand clock-hour" />
    </svg>
  );
}
