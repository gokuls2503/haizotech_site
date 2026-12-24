import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Steps through `count` items on a timer. Pauses while hovered or focused, stops for good once
 * the visitor picks one, and never runs for people who prefer reduced motion.
 */
export function useAutoCycle(count, { ms = 3500, enabled = true } = {}) {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [picked, setPicked] = useState(false);
  const running = enabled && !reduce && !paused && !picked && count > 1;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setActive((a) => (a + 1) % count), ms);
    return () => clearInterval(t);
  }, [running, count, ms]);

  return {
    active, setActive, running,
    pick: (i) => { setActive(i); setPicked(true); },
    pauseProps: {
      onPointerEnter: () => setPaused(true), onPointerLeave: () => setPaused(false),
      onFocus: () => setPaused(true), onBlur: () => setPaused(false),
    },
  };
}
