import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "../lib/utils";

/** A text's main headings, with a marker that follows the reader. `body` is a ref to the element holding the text. */
export default function Contents({ body, text }) {
  const [heads, setHeads] = useState([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const els = [...body.current.querySelectorAll("h2")];
    els.forEach((h, i) => { h.id = `part-${i + 1}`; });
    setHeads(els.map((h) => h.textContent));
    const onScroll = () => setActive(Math.max(0, els.findLastIndex((h) => h.getBoundingClientRect().top < 180)));
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [body, text]);
  if (heads.length < 2) return null;
  return (
    <nav aria-label="On this page" className="sticky top-28 border-l border-line">
      {heads.map((h, i) => (
        <a key={i} href={`#part-${i + 1}`} aria-current={i === active || undefined} className={cn("relative block py-2 pl-4 text-sm transition-colors", i === active ? "text-white" : "text-slate-500 hover:text-slate-300")}>
          {i === active && <motion.span layoutId="toc" className="absolute -left-px inset-y-1.5 w-0.5 rounded-full bg-cyan" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
          {h}
        </a>
      ))}
    </nav>
  );
}
