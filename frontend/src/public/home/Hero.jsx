import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { Magnetic, RotatingWords } from "../../components/motion";
import { ContentLink, useSection } from "../../lib/content";
import { cn } from "../../lib/utils";
import BusinessTown from "./BusinessTown";

/** Particle network that reacts to the cursor. Pure canvas, no dependency. */
function NetworkCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w, h, dpr, raf;
    const mouse = { x: -9999, y: -9999 };
    let pts = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(90, Math.floor((w * h) / 16000));
      pts = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      }));
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        const dx = p.x - mouse.x, dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < 140) { p.x += (dx / d) * 1.2; p.y += (dy / d) * 1.2; }
      }
      const light = document.documentElement.classList.contains("light");
      const lineAlpha = light ? 0.32 : 0.22;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i], b = pts[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            ctx.strokeStyle = light ? `rgba(30,111,217,${(1 - d / 130) * lineAlpha})` : `rgba(2,161,242,${(1 - d / 130) * lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        const md = Math.hypot(pts[i].x - mouse.x, pts[i].y - mouse.y);
        if (md < 200) {
          ctx.strokeStyle = `rgba(129,140,248,${(1 - md / 200) * 0.5})`;
          ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
      for (const p of pts) {
        ctx.fillStyle = light ? "rgba(30,111,217,0.55)" : "rgba(148,197,255,0.7)";
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    };
    const onLeave = () => { mouse.x = mouse.y = -9999; };

    resize(); draw();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden />;
}

export default function Hero() {
  const c = useSection("home", "hero");
  return (
    <section className="relative flex min-h-[100svh] items-center overflow-hidden pt-28 pb-16">
      <NetworkCanvas />
      <div className="hero-glow pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgb(22_34_120/0.55),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

      <div className={cn("container-x relative grid items-center gap-14 [&>*]:min-w-0", c.show_picture && "lg:grid-cols-[1.15fr_1fr]")}>
        <div>
          {c.eyebrow && (
            <motion.span initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="eyebrow">
              <Sparkles className="h-3.5 w-3.5" /> {c.eyebrow}
            </motion.span>
          )}
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 text-[2.6rem] font-bold leading-[1.04] sm:text-6xl xl:text-7xl"
          >
            {c.title}
            {c.words.length > 0 && <><br /><RotatingWords key={c.words.join()} className="pb-2" wordClassName="text-gradient" words={c.words} /></>}
            {c.last_line && <><br /><span className="text-slate-400">{c.last_line}</span></>}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="mt-7 max-w-xl text-lg text-slate-400"
          >
            {c.body}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.26 }} className="mt-9 flex flex-wrap gap-3">
            {c.button && (
              <Magnetic>
                <ContentLink to={c.button_to} className="btn-primary px-6 py-3.5 text-base">
                  {c.button} <ArrowUpRight className="h-4 w-4" />
                </ContentLink>
              </Magnetic>
            )}
            {c.second && (
              <ContentLink to={c.second_to} className="btn-ghost px-6 py-3.5 text-base">
                {c.second} <ArrowRight className="h-4 w-4" />
              </ContentLink>
            )}
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
            {c.points.map((t) => (
              <span key={t} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan shadow-[0_0_10px] shadow-cyan" />{t}
              </span>
            ))}
          </motion.div>
        </div>

        {c.show_picture && <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.8 }}
          className="relative"
        >
          <div className="absolute -inset-10 -z-10 rounded-full bg-brand/20 blur-[90px]" />
          {c.picture ? <img src={c.picture} alt="" className="w-full rounded-3xl object-cover" /> : <BusinessTown />}
        </motion.div>}
      </div>
    </section>
  );
}
