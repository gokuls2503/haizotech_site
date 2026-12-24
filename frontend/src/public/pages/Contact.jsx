import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Mail, MapPin, Phone, Send } from "lucide-react";
import { publicApi } from "../../lib/api";
import { useSection } from "../../lib/content";
import { useSettings } from "../../lib/usePublic";
import { WhatsAppIcon } from "../../lib/icons";
import { cn } from "../../lib/utils";
import { Reveal, Stagger, staggerItem } from "../../components/motion";
import { SentScene } from "../careers/scenes";
import { EditableHeader } from "../components";
import { ClockIcon, TalkItOverScene } from "../contact/scenes";

const SERVICES = ["custom_software", "web_mobile", "ai_systems", "network_it", "not_sure"];
const slideIn = { hidden: { opacity: 0, x: -28 }, show: { opacity: 1, x: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } };
const BUDGETS = ["lt_2l", "2_5l", "5_15l", "gt_15l", "not_sure"];

/** Google map of the working address; follows whatever is saved in Site settings. */
function OfficeMap({ address }) {
  return (
    <div className="card relative flex flex-1 overflow-hidden">
      {/* seen until the map has loaded over it */}
      <div aria-hidden className="absolute inset-0 grid place-items-center text-cyan">
        <span className="relative grid h-10 w-10 place-items-center"><span className="live-ping absolute inset-2 rounded-full bg-cyan/40" /><MapPin className="soft-bob h-8 w-8" /></span>
      </div>
      <iframe title={`Map showing ${address}`} src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&z=16&output=embed`}
        loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className="relative min-h-64 w-full border-0" />
    </div>
  );
}

/** One question's choices; the highlight glides to the one that is picked. */
function Choices({ name, options, value, onPick }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${name}-q`}>
      {options.map(([v, label]) => {
        const on = v === value;
        return (
          <motion.button key={v} type="button" aria-pressed={on} onClick={() => onPick(v)} whileTap={{ scale: 0.93 }}
            className={cn("relative rounded-full border px-3.5 py-1.5 text-sm transition-colors", on ? "border-transparent text-white" : "border-line text-slate-400 hover:border-line-strong hover:text-white")}>
            {on && <motion.span layoutId={`choice-${name}`} className="absolute -inset-px rounded-full border border-cyan bg-cyan/15" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
            <span className="relative">{label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

export default function Contact() {
  const { data: s } = useSettings();
  const d = useSection("contact", "details");
  const c = useSection("contact", "form");
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    name: "", email: "", company: "", phone: "", message: "", website: "",
    service: params.get("service") || "not_sure",
    budget: params.get("budget") || "not_sure",
  });
  const [status, setStatus] = useState("idle");
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setStatus("sending");
    setErrors({});
    try {
      await publicApi("/enquiries/", { method: "POST", body: form });
      setStatus("sent");
    } catch (err) {
      setErrors(err.status === 429 ? { form: "Too many submissions — please email us instead." } : err.data || { form: err.message });
      setStatus("idle");
    }
  };

  const choices = (field, values) => (
    <Choices name={field} value={form[field]} onPick={(v) => setForm((f) => ({ ...f, [field]: v }))} options={values.filter((v) => c[`${field}_${v}`]).map((v) => [v, c[`${field}_${v}`]])} />
  );
  const err = (k) => errors[k] && <motion.p role="alert" className="mt-1 text-xs text-rose" initial={{ x: 0 }} animate={{ x: [0, -6, 6, -4, 4, 0] }} transition={{ duration: 0.4 }}>{[].concat(errors[k])[0]}</motion.p>;
  const done = [form.name.trim(), /\S+@\S+\.\S+/.test(form.email), form.message.trim()].filter(Boolean).length / 3;

  return (
    <>
      <EditableHeader page="contact" aside={<TalkItOverScene />} />

      <section className="container-x grid gap-10 lg:grid-cols-[1fr_1.5fr]">
        <Stagger gap={0.1} className="flex min-w-0 flex-col gap-4">
          {[
            s?.email && { icon: Mail, motion: "icon-hop", label: d.email, value: s.email, href: `mailto:${s.email}`, note: d.email_note },
            s?.phone && { icon: Phone, motion: "icon-ring", label: d.phone, value: s.phone, href: `tel:${s.phone.replace(/\s/g, "")}`, note: d.phone_note },
            s?.whatsapp && { icon: WhatsAppIcon, motion: "icon-beat", label: d.whatsapp, value: d.whatsapp_text, href: `https://wa.me/${s.whatsapp}` },
            s?.address && { icon: MapPin, motion: "icon-hop", label: d.address, value: s.address },
            s?.response_time && { icon: ClockIcon, label: d.response, value: s.response_time },
          ].filter(Boolean).map((c, i) => {
            const Inner = (
              <div className={cn("card group flex gap-4 p-5 transition duration-300", c.href && "hover:-translate-y-0.5 hover:border-brand/50")}>
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/15 text-cyan transition duration-300 group-hover:scale-110 group-hover:bg-brand/25">
                  <span className={c.motion} style={{ animationDelay: `${1 + i * 0.7}s` }}><c.icon className="h-5 w-5" /></span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs uppercase tracking-wider text-slate-500">{c.label}</div>
                  <div className="mt-0.5 font-medium text-white">{c.value}</div>
                  {c.note && <div className="mt-0.5 text-xs text-slate-500">{c.note}</div>}
                </div>
                {c.href && <ArrowUpRight aria-hidden className="h-4 w-4 shrink-0 text-slate-500 transition duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-cyan" />}
              </div>
            );
            return (
              <motion.div key={c.label || i} variants={slideIn}>
                {c.href ? <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="block">{Inner}</a> : Inner}
              </motion.div>
            );
          })}
          {d.show_map && s?.address && <motion.div variants={slideIn} className="flex flex-1"><OfficeMap address={s.address} /></motion.div>}
        </Stagger>

        <Reveal delay={0.1} className="card relative flex min-w-0 flex-col overflow-hidden p-6 sm:p-10">
          {/* fills up as the required answers are given */}
          <motion.div aria-hidden className="absolute inset-x-0 top-0 h-1 origin-left bg-gradient-to-r from-cyan to-violet" initial={{ scaleX: 0 }} animate={{ scaleX: status === "sent" ? 1 : done }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
          <AnimatePresence mode="wait">
            {status === "sent" ? (
              <motion.div key="ok" role="status" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex min-h-[460px] flex-1 flex-col items-center justify-center text-center">
                <SentScene />
                <h2 className="mt-4 text-3xl font-bold">{c.sent_title.replace("{name}", form.name.trim().split(" ")[0])}</h2>
                <p className="mt-3 max-w-sm text-slate-400">{c.sent_body}</p>
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={submit} className="flex flex-1 flex-col space-y-6" exit={{ opacity: 0, y: -24, transition: { duration: 0.3 } }}
                initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }} variants={{ show: { transition: { staggerChildren: 0.1, delayChildren: 0.2 } } }}>
                <motion.div variants={staggerItem}>
                  <div className="label" id="service-q">{c.service_question}</div>
                  {choices("service", SERVICES)}
                </motion.div>
                <motion.div variants={staggerItem}>
                  <div className="label" id="budget-q">{c.budget_question}</div>
                  {choices("budget", BUDGETS)}
                </motion.div>
                <motion.div variants={staggerItem} className="field-glow grid gap-4 sm:grid-cols-2">
                  <div><label className="label" htmlFor="name">Full name *</label><input id="name" required className="input py-3" value={form.name} onChange={set("name")} autoComplete="name" />{err("name")}</div>
                  <div><label className="label" htmlFor="email">Work email *</label><input id="email" type="email" required className="input py-3" value={form.email} onChange={set("email")} autoComplete="email" />{err("email")}</div>
                  <div><label className="label" htmlFor="company">Company</label><input id="company" className="input py-3" value={form.company} onChange={set("company")} autoComplete="organization" /></div>
                  <div><label className="label" htmlFor="phone">Phone</label><input id="phone" className="input py-3" value={form.phone} onChange={set("phone")} autoComplete="tel" /></div>
                </motion.div>
                <motion.div variants={staggerItem} className="field-glow flex flex-1 flex-col">
                  <label className="label" htmlFor="message">{c.message} *</label>
                  <textarea id="message" required rows={6} className="input flex-1 py-3" value={form.message} onChange={set("message")}
                    placeholder={c.placeholder} />
                  {err("message")}
                </motion.div>
                {/* honeypot */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} className="absolute -left-[9999px]" aria-hidden />
                {errors.form && <p className="rounded-lg bg-rose/10 px-4 py-3 text-sm text-rose">{errors.form}</p>}
                <motion.div variants={staggerItem}><button className="btn-primary w-full py-3.5 text-base sm:w-auto" disabled={status === "sending"}>
                  <Send className={cn("h-4 w-4", status === "sending" ? "plane-fly" : "plane-idle")} /> {c.button}
                </button></motion.div>
                <p className="text-xs text-slate-500">{c.note}</p>
              </motion.form>
            )}
          </AnimatePresence>
        </Reveal>
      </section>
    </>
  );
}
