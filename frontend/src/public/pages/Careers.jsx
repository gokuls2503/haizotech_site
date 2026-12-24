import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Markdown from "react-markdown";
import { ArrowRight, Briefcase, ChevronDown, FileCheck2, Loader2, MapPin, Upload, X } from "lucide-react";
import { publicApi } from "../../lib/api";
import { Sections, Title, useSection } from "../../lib/content";
import { useJobs } from "../../lib/usePublic";
import { Reveal, Stagger, Tilt, staggerItem } from "../../components/motion";
import { GearsScene, OwnScene, SentScene, ShipScene, TalkScene, TeamScene } from "../careers/scenes";
import { EditableHeader, PageCTA, SectionHeading, Skeleton } from "../components";
import { cn } from "../../lib/utils";

const SCENES = {
  talk: { Scene: TalkScene, fill: "linear-gradient(135deg,#2c8bf2,#1b48b8)" },
  ship: { Scene: ShipScene, fill: "linear-gradient(135deg,#17a594,#0d5f6b)" },
  own: { Scene: OwnScene, fill: "linear-gradient(135deg,#7b72f5,#4038b5)" },
  team: { Scene: TeamScene, fill: "linear-gradient(135deg,#2a4bb8,#162278)" },
};
const list = { show: { transition: { staggerChildren: 0.07, delayChildren: 0.12 } } };
const row = { hidden: { opacity: 0, x: -14 }, show: { opacity: 1, x: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } } };

function ApplyModal({ job, onClose }) {
  const c = useSection("careers", "jobs");
  const [form, setForm] = useState({ name: "", email: "", phone: "", portfolio_url: "", cover_letter: "", website: "" });
  const [file, setFile] = useState(null);
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    setError("");
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (job) fd.append("job", job.id);
    if (file) fd.append("resume", file);
    try {
      await publicApi("/applications/", { method: "POST", body: fd });
      setState("sent");
    } catch (err) {
      setError(err.message);
      setState("idle");
    }
  };

  return (
    <motion.div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-modal="true" className="card max-h-[90vh] w-full max-w-lg overflow-y-auto bg-panel p-6 sm:p-8" initial={{ y: 60, scale: 0.94 }} animate={{ y: 0, scale: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26 }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs uppercase tracking-wider text-cyan">Apply</div>
            <h3 className="mt-1 text-xl font-bold">{job ? job.title : "General application"}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white" aria-label="Close"><X className="h-5 w-5 transition-transform duration-300 hover:rotate-90" /></button>
        </div>
        {state === "sent" ? (
          <div className="py-6 text-center" role="status">
            <SentScene />
            <p className="mt-2 text-lg font-semibold text-white">{c.sent_title}</p>
            <p className="mt-1 text-sm text-slate-400">{c.sent_body}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Name *</label><input required className="input" value={form.name} onChange={set("name")} /></div>
              <div><label className="label">Email *</label><input required type="email" className="input" value={form.email} onChange={set("email")} /></div>
              <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set("phone")} /></div>
              <div><label className="label">Portfolio / GitHub</label><input type="url" className="input" value={form.portfolio_url} onChange={set("portfolio_url")} placeholder="https://" /></div>
            </div>
            <div>
              <label className="label">Résumé (PDF/DOC, max 5 MB)</label>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong px-4 py-4 text-sm text-slate-400 transition hover:border-cyan hover:text-white">
                <motion.span key={file ? "ready" : "empty"} initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 380, damping: 14 }} className="shrink-0">
                  {file ? <FileCheck2 className="h-5 w-5 text-mint" /> : <Upload className="h-5 w-5" />}
                </motion.span>
                <span className="min-w-0 truncate">{file ? file.name : "Choose a file"}</span>
                <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => setFile(e.target.files[0])} />
              </label>
            </div>
            <div><label className="label">{c.question}</label><textarea rows={4} className="input" value={form.cover_letter} onChange={set("cover_letter")} /></div>
            <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} className="absolute -left-[9999px]" aria-hidden />
            {error && <p className="rounded-lg bg-rose/10 px-3 py-2 text-sm text-rose">{error}</p>}
            <button className="btn-primary w-full" disabled={state === "sending"}>
              {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />} {c.submit}
            </button>
          </form>
        )}
      </motion.div>
    </motion.div>
  );
}

export default function Careers() {
  const { data: jobs = [], isLoading } = useJobs();
  const c = useSection("careers", "jobs");
  const life = useSection("careers", "life");
  const [open, setOpen] = useState(null);
  const [applying, setApplying] = useState(undefined);

  return (
    <>
      <EditableHeader page="careers" aside={<GearsScene />} />

      <Sections page="careers" map={{
        jobs: (
      <section className="container-x">
        <Stagger className="mb-8 flex flex-wrap gap-2">
          {c.tags.map((t) => (
            <motion.span key={t} variants={staggerItem} whileHover={{ y: -3 }} className="rounded-full border border-line px-3 py-1 text-sm text-slate-400 transition-colors hover:border-cyan/50 hover:text-white">{t}</motion.span>
          ))}
        </Stagger>
        {isLoading && <Skeleton className="h-40" />}
        {!isLoading && jobs.length === 0 && (
          <Reveal className="card p-10 text-center">
            <Briefcase className="soft-bob mx-auto h-10 w-10 text-cyan" />
            <h2 className="mt-5 text-2xl font-bold">{c.empty_title}</h2>
            <p className="mx-auto mt-3 max-w-md text-slate-400">{c.empty_body}</p>
            <button onClick={() => setApplying(null)} className="btn-primary mt-7">{c.empty_button}</button>
          </Reveal>
        )}
        <div className="space-y-3">
          {jobs.map((j, i) => (
            <Reveal key={j.id} delay={Math.min(i, 5) * 0.08}>
              <div className={cn("card group relative overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:border-brand/50", open === j.id && "border-brand/50")}>
              <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1 origin-top bg-gradient-to-b from-cyan to-violet transition-transform duration-500 group-hover:scale-y-100", open === j.id ? "scale-y-100" : "scale-y-0")} />
              <button onClick={() => setOpen(open === j.id ? null : j.id)} className="flex w-full items-center gap-4 p-5 text-left sm:p-6" aria-expanded={open === j.id}>
                <span aria-hidden className="relative hidden h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-navy text-on-accent transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:grid">
                  <Briefcase className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-semibold">{j.title}</h3>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-400">
                    <span className="flex items-center gap-2 text-mint"><span aria-hidden className="relative h-2 w-2 rounded-full bg-mint"><span className="live-ping absolute inset-0 rounded-full bg-mint" /></span>Open</span>
                    <span>{j.department}</span>
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{j.location}</span>
                    <span>{j.employment_type_label}</span>
                  </div>
                </div>
                <ChevronDown className={cn("h-5 w-5 shrink-0 text-slate-500 transition duration-300", open === j.id && "rotate-180")} />
              </button>
              <AnimatePresence>
                {open === j.id && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
                    <div className="border-t border-line p-5 sm:p-6">
                      <p className="text-slate-300">{j.summary}</p>
                      {j.description && <div className="prose-hz"><Markdown>{j.description}</Markdown></div>}
                      {j.requirements?.length > 0 && (
                        <motion.ul className="mt-5 space-y-2.5" variants={list} initial="hidden" animate="show">
                          {j.requirements.map((r) => (
                            <motion.li key={r} variants={row} className="flex gap-2.5 text-sm text-slate-300">
                              <svg viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-cyan" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                <motion.path d="m4 12.500 5.500 5.500L20 6.500" variants={{ hidden: { pathLength: 0 }, show: { pathLength: 1, transition: { delay: 0.15, duration: 0.35 } } }} />
                              </svg>
                              {r}
                            </motion.li>
                          ))}
                        </motion.ul>
                      )}
                      <button onClick={() => setApplying(j)} className="btn-primary group/apply mt-6">{c.apply} <ArrowRight className="h-4 w-4 transition-transform group-hover/apply:translate-x-1" /></button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              </div>
            </Reveal>
          ))}
        </div>
        {jobs.length > 0 && (
          <p className="mt-6 text-sm text-slate-400">{c.general_text} <button onClick={() => setApplying(null)} className="text-cyan hover:underline">{c.general_link}</button></p>
        )}
      </section>
        ),
        life: (
      <section className="container-x mt-28">
        <SectionHeading eyebrow={life.eyebrow} title={<Title c={life} />}>{life.body}</SectionHeading>
        <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {life.items.map(({ title: t, scene }, i) => {
            const { Scene, fill } = SCENES[scene] || SCENES.talk;
            return (
            <motion.div key={i} variants={staggerItem}>
              <Tilt max={7} className="h-full">
                <div className="force-dark h-full overflow-hidden rounded-3xl p-6" style={{ background: fill }}>
                  <div className="h-32"><Scene /></div>
                  <h3 className="mt-5 text-lg font-semibold">{t}</h3>
                </div>
              </Tilt>
            </motion.div>
            );
          })}
        </Stagger>
      </section>
        ),
        cta: <PageCTA page="careers" />,
      }} />

      <AnimatePresence>{applying !== undefined && <ApplyModal job={applying} onClose={() => setApplying(undefined)} />}</AnimatePresence>
    </>
  );
}
