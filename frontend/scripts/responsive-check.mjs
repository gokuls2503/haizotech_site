#!/usr/bin/env node
/**
 * Responsive check: opens every public and admin page at phone, tablet, laptop
 * and desktop widths, in dark and light themes, and fails if anything overflows
 * the viewport horizontally. Screenshots go to frontend/.responsive/ for review.
 *
 * Run it after every UI change (dev servers must be running):
 *
 *   npm run check:responsive
 *   ADMIN_USER=admin@haizotech.local ADMIN_PASS=... npm run check:responsive   # include admin pages
 *
 * Options (env): BASE_URL (default http://localhost:5173), PAGES=/,/our-work (limit pages),
 *   WIDTHS=375,768 (limit widths), THEMES=dark (limit themes), SHOTS=0 (skip screenshots),
 *   BROWSER=path/to/chrome-or-edge
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://localhost:5173";
const OUT = path.resolve(import.meta.dirname, "..", ".responsive");

const VIEWPORTS = [
  { name: "phone", width: 375, height: 812, mobile: true },
  { name: "tablet", width: 768, height: 1024, mobile: true },
  { name: "laptop", width: 1024, height: 768 },
  { name: "desktop", width: 1440, height: 900 },
].filter((v) => !process.env.WIDTHS || process.env.WIDTHS.split(",").includes(String(v.width)));

const THEMES = (process.env.THEMES || "dark,light").split(",");

const PUBLIC = [
  "/", "/our-work", "/our-work/flokwave", "/our-work/ejectsite", "/services", "/services/ai-systems-integrations", "/services/custom-software-development",
  "/about", "/careers", "/blog", "/contact", "/privacy", "/terms", "/no-such-page",
];
const ADMIN = [
  "/admin", "/admin/projects", "/admin/projects/1", "/admin/tasks", "/admin/leads", "/admin/clients",
  "/admin/applications", "/admin/subscriptions", "/admin/subscriptions?tab=subscribers", "/admin/content/pages/home", "/admin/content/pages/about", "/admin/content/services", "/admin/content/client-work",
  "/admin/content/posts", "/admin/team", "/admin/settings", "/admin/profile",
];

function findBrowser() {
  const candidates = [
    process.env.BROWSER,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ];
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error("No Chrome/Edge found. Set BROWSER=/path/to/browser");
  return found;
}

/**
 * Runs in the page. Flags
 *  - any element that sticks out past the right edge and widens the page, and
 *  - any visible text cut off at the right edge by an overflow-hidden parent (looks broken, but
 *    doesn't widen the page).
 * Content inside a horizontal scroller (overflow-x auto/scroll, e.g. kanban boards, tables) is fine,
 * as is anything inside [data-overflow-ok] (intentional, e.g. marquees).
 */
function detectOverflow() {
  const vw = document.documentElement.clientWidth;
  const ancestors = (el) => { const a = []; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) a.push(p); return a; };
  const inScroller = (el) => ancestors(el).some((p) => ["auto", "scroll"].includes(getComputedStyle(p).overflowX));
  const clipped = (el) => ancestors(el).some((p) => ["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(p).overflowX));
  const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const invisible = (el) => {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.visibility === "hidden" || Number(s.opacity) === 0 || p.getAttribute("aria-hidden") === "true") return true;
    }
    return false;
  };
  const describe = (el) => {
    const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 4).join(".") : "";
    const text = (el.innerText || "").trim().slice(0, 40).replace(/\s+/g, " ");
    return `<${el.tagName.toLowerCase()}${cls ? "." + cls : ""}> "${text}"`;
  };
  const offenders = [];
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.right <= vw + 1) continue;
    if (getComputedStyle(el).position === "fixed" || el.closest("[data-overflow-ok]")) continue;
    if (!clipped(el)) offenders.push(`${describe(el)} right=${Math.round(r.right)} > ${vw}`);
    else if (hasOwnText(el) && !inScroller(el) && !invisible(el) && r.left < vw)
      offenders.push(`${describe(el)} text cut off at the right edge (right=${Math.round(r.right)} > ${vw})`);
    if (offenders.length > 5) break;
  }
  const pageOverflow = document.documentElement.scrollWidth > vw + 1;
  return { pageOverflow, scrollWidth: document.documentElement.scrollWidth, vw, offenders };
}

const pagesFilter = process.env.PAGES?.split(",");
const withAdmin = !!(process.env.ADMIN_USER && process.env.ADMIN_PASS);
const pages = [...PUBLIC, "/admin/login", ...(withAdmin ? ADMIN : [])].filter((p) => !pagesFilter || pagesFilter.includes(p));
const shots = process.env.SHOTS !== "0";
if (shots) mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ["--no-first-run"] });
const failures = [];
const errors = new Set();

try {
  for (const theme of THEMES) {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument((t) => localStorage.setItem("hz_theme_choice", t), theme);
    page.on("pageerror", (e) => errors.add(e.message));
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.add(m.text()));

    if (withAdmin) {
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(BASE + "/admin/login", { waitUntil: "networkidle0" });
      if (await page.$("#u")) { // not already signed in from a previous theme pass
      await page.type("#u", process.env.ADMIN_USER);
      await page.type("#p", process.env.ADMIN_PASS);
      await Promise.all([page.waitForNavigation({ waitUntil: "networkidle0" }).catch(() => {}), page.click("button[type=submit]")]);
      }
    }

    for (const vp of VIEWPORTS) {
      await page.setViewport({ width: vp.width, height: vp.height, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
      for (const p of pages) {
        if (p === "/admin/login" && withAdmin) continue; // logged in: would redirect
        await page.goto(BASE + p, { waitUntil: "networkidle0" });
        // scroll through so lazy/whileInView content renders at its final size
        await page.evaluate(async () => {
          for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
          window.scrollTo(0, 0);
        });
        await new Promise((r) => setTimeout(r, 700));
        const res = await page.evaluate(detectOverflow);
        const tag = `${theme} ${vp.name}(${vp.width}) ${p}`;
        if (res.pageOverflow || res.offenders.length) {
          failures.push(`${tag}: page ${res.scrollWidth}px wide in ${res.vw}px viewport\n      ${res.offenders.join("\n      ")}`);
          console.log(`✗ ${tag}`);
        } else {
          console.log(`✓ ${tag}`);
        }
        if (shots) {
          const file = `${theme}-${vp.width}-${p.replace(/\//g, "_").replace(/^_$/, "home").replace(/^_/, "")}.png`;
          await page.screenshot({ path: path.join(OUT, file), fullPage: true });
        }
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}

if (!withAdmin) console.log("\n(admin pages skipped: set ADMIN_USER and ADMIN_PASS to include them)");
if (errors.size) console.log("\nConsole errors:\n  " + [...errors].slice(0, 10).join("\n  "));
if (failures.length) {
  console.log(`\n${failures.length} responsive problem(s):\n  ` + failures.join("\n  "));
  process.exit(1);
}
console.log(`\nAll pages fit every viewport.${shots ? ` Screenshots: ${OUT}` : ""}`);
process.exit(0); // the browser connection can otherwise keep the script open
