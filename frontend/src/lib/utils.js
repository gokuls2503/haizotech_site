export const cn = (...c) => c.filter(Boolean).join(" ");

export function formatDate(value, opts = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", opts);
}

export function timeAgo(value) {
  if (!value) return "";
  const s = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  const units = [["y", 31536000], ["mo", 2592000], ["d", 86400], ["h", 3600], ["m", 60]];
  for (const [u, sec] of units) if (s >= sec) return `${Math.floor(s / sec)}${u} ago`;
  return "just now";
}

export function daysUntil(date) {
  if (!date) return null;
  const d = new Date(date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
}

export function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";
}

export const money = (v) =>
  v == null || v === "" ? "—" : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

/** Always with paise, for documents and columns of figures. */
export const exact = (v) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** 1.5K, 2.4L, 1.2Cr: short enough for a chart axis. */
export const shortMoney = (v) => {
  const [n, unit] = v >= 1e7 ? [v / 1e7, "Cr"] : v >= 1e5 ? [v / 1e5, "L"] : v >= 1e3 ? [v / 1e3, "K"] : [v, ""];
  return `₹${Number(n.toFixed(2))}${unit}`;
};

/** Today plus some days, as YYYY-MM-DD in local time. */
export const isoDay = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return d.toLocaleDateString("en-CA"); };

/** Amount in its own currency, with decimals only when there are any. */
export const price = (v, currency = "INR") =>
  v == null || v === "" ? "—" : Number(v).toLocaleString("en-IN", { style: "currency", currency, minimumFractionDigits: Number(v) % 1 ? 2 : 0, maximumFractionDigits: 2 });
