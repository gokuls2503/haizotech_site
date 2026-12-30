import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { cn, formatDate } from "../lib/utils";
import { lineAmount } from "./BillLines";
import { fillIn } from "./quoteKinds";
import { inWords } from "./words";

const NAVY = "bg-[#1b3a8a]", INK = "text-[#1b3a8a]", LINE = "border-[#c3d3ec]", TINT = "bg-[#e7f0fa]";
const HEAD = "quote-head";
const longDate = (iso) => (iso ? formatDate(iso, { day: "numeric", month: "long", year: "numeric" }) : "");
const rupees = (v) => Number(v).toLocaleString("en-IN", { minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const lines = (text) => String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);

/* ---------------------------------------------------------------- letterhead */

/** The company's paper with something written on it. Sizes follow the width of the sheet, not of the screen. */
function Sheet({ s, children, className }) {
  const me = s.company;
  const [, first, last] = me.company_name.match(/^(.+?)([A-Z][a-z]*)$/) || [null, me.company_name, ""];
  const contacts = [
    [MapPin, [(me.registered_address || me.address || "").replace(/,?\s*India\s*$/, "")]],
    [Phone, [me.phone, s.second_phone]], [Globe, [s.website]], [Mail, [me.email]],
  ].map(([I, all]) => [I, all.filter(Boolean)]).filter(([, all]) => all.length);
  return (
    <div className={cn("@container relative flex flex-col overflow-hidden bg-[#fff] text-[#1a1a1a]", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-1.5 rounded-[26px] border-2 border-[#5f8fd0]" />
      <svg aria-hidden viewBox="0 0 310 84" className="pointer-events-none absolute right-1.5 top-1.5 w-[33%] rounded-tr-[26px]"><path d="M0 0H310V84H93Z" fill="#0a7bff" /><path d="M32 0H310V84H114Z" fill="#003da5" /></svg>
      <img aria-hidden src="/letterhead-logo.svg" alt="" className="pointer-events-none absolute left-1/2 top-1/2 w-[52%] -translate-x-1/2 -translate-y-1/2 opacity-[0.06]" />
      <header className="relative px-[9.2%] pt-9 @2xl:pt-12">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/letterhead-logo.svg" alt="" className="h-10 @2xl:h-[64px]" />
            <div className="min-w-0 quote-name">
              <p className="text-2xl font-bold uppercase leading-none tracking-wide text-[#1b3a8a] @2xl:text-[37px]">{first}<span className="text-[#3b7ded]">{last}</span></p>
              {s.strapline && <p className="mt-1.5 text-[10px] uppercase leading-tight @2xl:text-[13px]">{s.strapline}</p>}
            </div>
          </div>
          {s.gst_number && <p className="quote-name text-[11px] font-bold @2xl:text-[13px]">GSTIN: {s.gst_number}</p>}
        </div>
        <div className="relative mt-3 h-[3px] rounded bg-[#1450ad]"><span className="absolute -right-1 -top-[3px] h-[9px] w-[9px] rounded-full bg-[#1450ad]" /></div>
      </header>
      <div className="relative flex-1 px-[9.2%] pt-6 quote-text text-[12px] leading-[1.45]">{children}</div>
      <footer className="relative px-[5.4%] pb-8 pt-4 quote-name">
        <div className="flex items-end">
          <svg aria-hidden viewBox="0 0 220 44" className="h-6 shrink-0 @2xl:h-9"><path d="M0 0H118L142 22 118 44H0Z" fill="#003da5" /><path d="M126 0H144L168 22 144 44H126L150 22Z" fill="#0047b8" /><path d="M152 0H170L194 22 170 44H152L176 22Z" fill="#0a6ff0" /><path d="M178 0H196L220 22 196 44H178L202 22Z" fill="#4d9bff" /></svg>
          <span className="h-[3px] flex-1 bg-[#1450ad]" />
        </div>
        <ul className="mt-5 grid gap-x-3 gap-y-3 text-[12px] leading-snug @2xl:flex @2xl:justify-between">
          {contacts.map(([I, all], i) => (
            <li key={i} className={cn("flex min-w-0 items-center gap-2.5", i === 0 && "@2xl:max-w-[32%]", i > 0 && "@2xl:shrink-0 @2xl:whitespace-nowrap @2xl:border-l-2 @2xl:border-[#9dbbe4] @2xl:pl-3")}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#003da5] text-[#fff]"><I className="h-4 w-4" /></span>
              <span className="min-w-0 break-words">{all.map((t) => <span key={t} className="block">{t}</span>)}</span>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}

/* ---------------------------------------------------------------- content, as blocks that are never split */

const Heading = ({ children }) => <h2 className={cn("border-b border-[#3b5fb5] pb-1 pt-4 text-[14px] font-bold uppercase tracking-wide", HEAD, INK)}>{children}</h2>;
const Bullet = ({ children }) => <p className="flex gap-2.5 pl-5 pt-1"><span aria-hidden className="mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#3b7ded]" /><span className="min-w-0 break-words">{children}</span></p>;

/** A table as blocks: whole when short, row by row when it may have to continue on the next page. */
function table(cols, head, rows) {
  const row = (cells, i, kind) => (
    <div key={i} className={cn("grid border-x border-b", LINE, kind === "head" && cn("border-[#1b3a8a] text-[12.5px] font-bold text-[#fff]", NAVY, HEAD), kind === "sum" && cn("font-bold", TINT))} style={{ gridTemplateColumns: cols }}>
      {cells.map((c, n) => <div key={n} className={cn("min-w-0 break-words px-2 py-[5px] @2xl:px-2.5", n > 0 && kind !== "head" && cn("border-l", LINE), n === cells.length - 1 && cells.length > 2 && "text-right", cells.length > 2 && n === cells.length - 2 && head[n] === "Share" && "text-right")}>{c}</div>)}
    </div>
  );
  const top = row(head, "head", "head"), body = rows.map(({ cells, sum }, i) => row(cells, i, sum && "sum"));
  if (rows.length <= 14) return [{ el: <div className="pt-2.5">{top}{body}</div> }];
  return [{ el: <div className="pt-2.5">{top}</div>, keep: true }, ...body.map((el, i) => ({ el, keep: i >= body.length - 4 && i < body.length - 1 }))];
}

function blocksOf(d, s, c, sums) {
  const me = s.company, name = c?.company || c?.name || "", until = longDate(d.valid_until);
  const say = (t) => fillIn(t, name, until);
  const items = (d.items || []).filter((l) => l.description?.trim());
  const monthly = d.billing === "monthly", gst = Number(d.gst_rate);
  const extras = (d.optional_services || []).filter((r) => r.name), plan = (d.payment_plan || []).filter((r) => r.milestone);
  const steps = (d.timeline || []).filter((r) => r.period || r.milestone), terms = lines(d.notes), open = extras.some((r) => !Number(r.amount));
  const scope = items.some((l) => l.details || l.points?.length);
  const facts = (rows) => rows.map(([k, v, bold]) => <p key={k} className="break-words">{bold ? <b className={HEAD}>{k}: </b> : `${k}: `}{v}</p>);
  // whole rupees for each share, the last one takes what is left so that they add up to the total
  let left = sums.total;
  const parts = plan.map((r, i) => { const n = i === plan.length - 1 ? left : Math.round((sums.total * Number(r.share || 0)) / 100); left = Math.round((left - n) * 100) / 100; return n; });
  const whole = plan.reduce((n, r) => n + Number(r.share || 0), 0);

  return [
    { el: <div className="text-center"><h1 className={cn("text-[22px] font-bold uppercase leading-tight tracking-wider", HEAD, INK)}>Quotation</h1>{d.subject && <p className="pt-1 text-[12px] italic text-[#555] quote-head">{say(d.subject)}</p>}</div> },
    { el: (
      <div className="pt-3">
        <div className={cn("grid border bg-[#f1f6fd] @lg:grid-cols-2", LINE)}>
          <div className="min-w-0 px-2.5 py-2"><b className={cn("uppercase", HEAD, INK)}>Quotation to</b><p className={cn("break-words font-bold", HEAD)}>{name || "—"}</p>{facts([["Attn", c?.company ? c.name : ""], ["Phone", c?.phone], ["Email", c?.email], ["GSTIN", c?.gst_number]])}</div>
          <div className={cn("min-w-0 border-t px-2.5 py-2 @lg:border-l @lg:border-t-0", LINE)}><b className={cn("uppercase", HEAD, INK)}>Quotation details</b>{facts([["Quote No.", d.number || "Given when saved", 1], ["Date", longDate(d.issued_on), 1], until && ["Valid until", until, 1], d.prepared_by && ["Prepared by", d.prepared_by, 1], s.gst_number && [`${me.company_name} GSTIN`, s.gst_number, 1]].filter(Boolean))}</div>
        </div>
      </div>) },
    (d.greeting || d.intro) && { el: <div className="space-y-1 pt-3">{d.greeting && <p>{d.greeting}</p>}{d.intro && <p className="whitespace-pre-line break-words">{say(d.intro)}</p>}</div> },

    ...(scope ? [{ el: <Heading>Scope of work</Heading>, keep: true }, ...items.map((l, i) => ({ el: (
      <div className="pt-2">
        <p className="break-words"><b className={cn(HEAD, INK)}>{i + 1}. {say(l.description)}</b>{l.details && <> — {say(l.details)}</>}</p>
        {l.points?.filter((p) => p.trim()).map((p, n) => <Bullet key={n}>{say(p)}</Bullet>)}
      </div>) }))] : []),

    { el: <Heading>Commercials — {monthly ? "every month" : "one-time development"}</Heading>, keep: true },
    ...table("2.6rem minmax(0,1fr) minmax(5.5rem,19%)", ["#", "Item", "Amount (₹)"], [
      ...items.map((l, i) => ({ cells: [i + 1, <>{say(l.description)}{Number(l.quantity) !== 1 && <span className="text-[#555]"> ({Number(l.quantity)} × {rupees(l.rate || 0)})</span>}</>, l.rate === "" || l.rate == null ? "" : rupees(lineAmount(l))] })),
      { sum: true, cells: ["", "Subtotal", rupees(sums.subtotal)] },
      sums.discount > 0 && { cells: ["", "Discount", `− ${rupees(sums.discount)}`] },
      sums.gst > 0 && { cells: ["", `GST @ ${gst}%`, rupees(sums.gst)] },
      { sum: true, cells: ["", `Total (${monthly ? "per month" : "one-time"})`, rupees(sums.total)] },
    ].filter(Boolean)),
    sums.total > 0 && { el: <p className="pt-2"><b>Amount in words:</b> Rupees {inWords(sums.total)}</p> },

    ...(extras.length ? [
      { el: <Heading>Optional services (not included in total)</Heading>, keep: true },
      ...table("2.6rem minmax(0,1fr) minmax(6.5rem,23%)", ["#", "Service", monthly ? "Amount (₹)" : "Amount (₹ / month)"], extras.map((r, i) => ({ cells: [i + 1, say(r.name), Number(r.amount) ? rupees(r.amount) : "*"] }))),
      { el: <p className="pt-2 font-bold">{open && "* Price on request. "}Optional services are billed only if opted for{gst > 0 && `, plus GST @ ${gst}%`}.</p> },
    ] : []),
    d.exclusions && { el: <p className="whitespace-pre-line break-words pt-2"><b>Not included:</b> {say(d.exclusions)}</p> },

    ...(steps.length ? [{ el: <Heading>{monthly ? "Plan of work" : "Project timeline"}</Heading>, keep: true }, ...table("minmax(4.5rem,17%) minmax(0,1fr)", ["Period", "Milestone"], steps.map((r) => ({ cells: [r.period, say(r.milestone)] })))] : []),
    d.duration && { el: <p className="break-words pt-2">{say(d.duration)}</p> },

    ...(plan.length ? [
      { el: <Heading>Payment terms</Heading>, keep: true },
      ...table("minmax(0,1fr) minmax(3.7rem,14%) minmax(5.5rem,25%)", ["Milestone", "Share", sums.gst > 0 ? "Amount incl. GST (₹)" : "Amount (₹)"], [
        ...plan.map((r, i) => ({ cells: [say(r.milestone), `${Number(r.share || 0)}%`, rupees(parts[i])] })),
        { sum: true, cells: ["Total", `${whole}%`, rupees(sums.total)] },
      ]),
    ] : []),
    ...lines(d.payment_notes).map((t, i) => ({ el: <div className={i ? "" : "pt-1.5"}><Bullet>{say(t)}</Bullet></div> })),

    ...(terms.length ? [{ el: <Heading>Terms & conditions</Heading>, keep: true }, ...terms.map((t, i) => ({ el: <p className="flex gap-1.5 pl-5 pt-1"><b className={cn("shrink-0", HEAD, INK)}>{i + 1}.</b><span className="min-w-0 break-words">{say(t)}</span></p>, keep: i >= terms.length - 2 }))] : []),
    { el: (
      <div className="grid grid-cols-2 gap-x-6 pt-7 @2xl:gap-x-14">
        {[[`For ${me.company_name}`, d.signatory], [`Accepted by ${name || "client"}`, ""]].map(([who, signs]) => (
          <div key={who} className="min-w-0"><b className={cn("block break-words", HEAD, INK)}>{who}</b><div className="mt-11 border-t border-[#1a1a1a] pt-1.5"><b className={HEAD}>Authorised Signatory</b><p className="break-words">Name: {signs}</p><p>Date:</p></div></div>
        ))}
      </div>) },
  ].filter(Boolean);
}

/* ---------------------------------------------------------------- paper */

const A4 = "h-[296.5mm] w-[210mm]";

/** Puts the blocks on as many A4 sheets as they need. A heading always stays with what follows it. */
function paginate(heights, blocks, room) {
  const pages = [[]];
  let used = 0;
  for (let i = 0; i < blocks.length; ) {
    let end = i, size = heights[i];
    while (blocks[end].keep && end + 1 < blocks.length) size += heights[++end];
    if (used && used + size > room) { pages.push([]); used = 0; }
    for (; i <= end; i++) { pages.at(-1).push(i); used += heights[i]; }
  }
  return pages;
}

/** The printed version, measured out of sight. Browsers can't repeat a letterhead reliably, so each page gets its own. */
function PrintedQuote({ s, blocks }) {
  const box = useRef(null);
  const [pages, setPages] = useState([]);
  useLayoutEffect(() => {
    const sheet = box.current.firstChild, body = sheet.querySelector("[data-measure]");
    const room = body.parentElement.clientHeight - parseFloat(getComputedStyle(body.parentElement).paddingTop);
    const next = paginate([...body.children].map((n) => n.getBoundingClientRect().height), blocks, room);
    setPages((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, [blocks, s]);
  return createPortal(
    <div className="quote-print paper" aria-hidden>
      <style>{"@media print { @page { size: A4; margin: 0; } }"}</style>
      <div ref={box} className="quote-measure"><Sheet s={s} className={A4}><div data-measure className="absolute inset-x-[9.2%]">{blocks.map((b, i) => <div key={i} className="flow-root">{b.el}</div>)}</div></Sheet></div>
      {pages.map((page, n) => <div key={n} className="quote-page"><Sheet s={s} className={A4}>{page.map((i) => blocks[i] && <div key={i} className="flow-root">{blocks[i].el}</div>)}</Sheet></div>)}
    </div>,
    document.body,
  );
}

/** A quotation as the client gets it: one long sheet on screen, A4 pages with the letterhead when printed. */
export default function Quote({ d, s, client, sums }) {
  const blocks = useMemo(() => blocksOf(d, s, client, sums), [d, s, client, sums]);
  return (
    <>
      <article className="paper mx-auto max-w-[820px] overflow-hidden rounded-2xl shadow-xl"><Sheet s={s} className="min-h-[1000px]">{blocks.map((b, i) => <Fragment key={i}>{b.el}</Fragment>)}</Sheet></article>
      <PrintedQuote s={s} blocks={blocks} />
    </>
  );
}

export const quoteSums = (d) => ({ subtotal: Number(d.subtotal), discount: Number(d.discount), gst: Number(d.gst_amount), total: Number(d.total) });
