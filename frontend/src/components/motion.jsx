import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { cn } from "../lib/utils";

/** Fade + rise into view once. */
export function Reveal({ children, delay = 0, y = 24, className, as = "div" }) {
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </M>
  );
}

/** Children stagger in one after another. */
export function Stagger({ children, className, gap = 0.08 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: "-60px" }}
      variants={{ show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </motion.div>
  );
}

export const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

/** Element drifts toward the cursor while hovered. */
export function Magnetic({ children, strength = 0.3, className }) {
  const ref = useRef(null);
  const x = useSpring(0, { stiffness: 200, damping: 15 });
  const y = useSpring(0, { stiffness: 200, damping: 15 });
  return (
    <motion.div
      ref={ref}
      // default display only when the caller didn't choose one (e.g. "hidden sm:block")
      className={cn(!/(^|\s)(hidden|block|inline-block|flex|inline-flex|grid)(\s|$)/.test(className || "") && "inline-block", className)}
      style={{ x, y }}
      onMouseMove={(e) => {
        const r = ref.current.getBoundingClientRect();
        x.set((e.clientX - r.left - r.width / 2) * strength);
        y.set((e.clientY - r.top - r.height / 2) * strength);
      }}
      onMouseLeave={() => { x.set(0); y.set(0); }}
    >
      {children}
    </motion.div>
  );
}

/** Card with a radial light that follows the cursor. */
export function SpotlightCard({ children, className, color = "30 130 232", ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--x", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--y", `${e.clientY - r.top}px`);
  };
  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-line bg-panel/60 transition-colors hover:border-line-strong",
        className
      )}
      {...rest}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(420px circle at var(--x) var(--y), rgb(${color} / 0.16), transparent 45%)`,
        }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

/** 3D tilt toward the cursor. */
export function Tilt({ children, className, max = 8 }) {
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [max, -max]), { stiffness: 150, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-max, max]), { stiffness: 150, damping: 18 });
  return (
    <motion.div
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width);
        my.set((e.clientY - r.top) / r.height);
      }}
      onMouseLeave={() => { mx.set(0.5); my.set(0.5); }}
    >
      {children}
    </motion.div>
  );
}

/** Animates the numeric part of a value like "99.9%" or "24/7" when visible. */
export function Counter({ value, className }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const match = String(value).match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  const number = match && parseFloat(match[2].replaceAll(",", ""));
  // "0%" has nothing to count up to, so it counts down
  const start = match && number === 0 && match[3].startsWith("%") ? 100 : 0;
  const [display, setDisplay] = useState(match && !reduce ? `${match[1]}${start}${match[3]}` : value);

  useEffect(() => {
    if (reduce) { setDisplay(value); return; }
    if (!inView || !match) return;
    const decimals = match[2].includes(".") ? match[2].split(".")[1].length : 0;
    const controls = animate(start, number, {
      duration: 1.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(`${match[1]}${match[2].includes(",") ? v.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : v.toFixed(decimals)}${match[3]}`),
      onComplete: () => setDisplay(value),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value, reduce]);

  return <span ref={ref} className={className}>{display}</span>;
}

/** Infinite horizontal ticker. Pauses on hover. */
export function Marquee({ children, className, reverse }) {
  return (
    <div data-overflow-ok className={cn("group relative flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]", className)}>
      <div
        className="flex w-max shrink-0 animate-marquee gap-4 pr-4 group-hover:[animation-play-state:paused]"
        style={reverse ? { animationDirection: "reverse" } : undefined}
      >
        {children}
        {children}
      </div>
    </div>
  );
}

/** Cycles through words with a slide-up transition. */
export function RotatingWords({ words, interval = 2600, className, wordClassName }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % words.length), interval);
    return () => clearInterval(t);
  }, [words.length, interval]);
  return (
    <span className={cn("relative inline-grid max-w-full overflow-hidden align-bottom", className)}>
      {words.map((w, n) => (
        <motion.span
          key={w}
          // wraps on narrow screens instead of pushing the layout wider than the viewport
          className={cn("col-start-1 row-start-1 text-balance sm:whitespace-nowrap", wordClassName)}
          initial={false}
          animate={{ y: n === i ? "0%" : n === (i - 1 + words.length) % words.length ? "-110%" : "110%", opacity: n === i ? 1 : 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden={n !== i}
        >
          {w}
        </motion.span>
      ))}
    </span>
  );
}
