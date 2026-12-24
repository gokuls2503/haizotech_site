import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Deep link to a section (`/page#id`): scroll once the content above it has loaded. */
export function useHashScroll(id, ready = true) {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!ready || hash !== `#${id}`) return;
    const frame = requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [id, ready, hash, key]);
}
