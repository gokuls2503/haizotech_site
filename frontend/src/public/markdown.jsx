import { motion } from "framer-motion";
import { Reveal } from "../components/motion";

const inTurn = { initial: "hidden", whileInView: "show", viewport: { once: true, margin: "-40px" }, variants: { show: { transition: { staggerChildren: 0.14, delayChildren: 0.15 } } } };
const slide = { hidden: { opacity: 0, x: -24 }, show: { opacity: 1, x: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } };

/** Lists written in the admin: bullets become ticks, numbered lists become steps, one after another. */
export const LISTS = {
  ul: ({ children }) => <motion.ul className="md-ticks" {...inTurn}>{children}</motion.ul>,
  ol: ({ children }) => <motion.ol className="md-steps" {...inTurn}>{children}</motion.ol>,
  li: ({ children }) => <motion.li variants={slide}>{children}</motion.li>,
};

/** Long reads: every block also eases in as it is reached. */
export const ARTICLE = {
  ...LISTS,
  h2: ({ children }) => <motion.h2 className="md-heading" initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }} variants={slide}>{children}</motion.h2>,
  p: ({ children }) => <Reveal as="p" y={14}>{children}</Reveal>,
  blockquote: ({ children }) => <motion.blockquote initial="hidden" whileInView="show" viewport={{ once: true, margin: "-40px" }} variants={slide}>{children}</motion.blockquote>,
  pre: ({ children }) => <Reveal><pre>{children}</pre></Reveal>,
  img: ({ src, alt }) => (
    <motion.img src={src} alt={alt || ""} loading="lazy" className="w-full rounded-2xl border border-line" initial={{ opacity: 0, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
  ),
};
