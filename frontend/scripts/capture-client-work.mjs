#!/usr/bin/env node
/**
 * Takes a screenshot of each client website on the Our work page that has no image yet. The card
 * shows it when the website can't be shown live.
 *
 *   ADMIN_USER=... ADMIN_PASS=... npm run capture:clients              # only saves the pictures
 *   ADMIN_USER=... ADMIN_PASS=... UPLOAD=1 npm run capture:clients     # also puts them on the site
 *
 * Pictures go to frontend/.client-work/ (ignored by git). Options (env):
 *   SITE (default http://localhost:5173), FORCE=1 (also replace existing images), UPLOAD=1,
 *   BROWSER=path/to/chrome-or-edge
 *
 * The password and tokens stay in this process: they are never printed, saved, or given to the browser.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { findBrowser } from "./find-browser.mjs";

const OUT = path.resolve(import.meta.dirname, "..", ".client-work");
const VIEW = { width: 1440, height: 900, deviceScaleFactor: 2 }; // 16:10, saved at 2880x1800
const MAX_BYTES = 8 * 1024 * 1024; // the site's upload limit
const FORCE = process.env.FORCE === "1";
const UPLOAD = process.env.UPLOAD === "1";
const { ADMIN_USER, ADMIN_PASS } = process.env;
delete process.env.ADMIN_PASS; // Chrome would inherit it

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stop = (message) => { console.error(message); process.exit(1); };

/* ------------------------------------------------------------------ API */
let site;
try { site = new URL(process.env.SITE || "http://localhost:5173"); } catch { stop("SITE must be a full address, like https://example.com"); }
const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
if (site.protocol !== "https:" && !(site.protocol === "http:" && isLocal)) stop("SITE must start with https://, so the password isn't sent in the clear.");
if (!ADMIN_USER || !ADMIN_PASS) stop("Set ADMIN_USER and ADMIN_PASS.");

let access = "";

async function request(route, { method = "GET", json, form } = {}) {
  let res;
  try {
    res = await fetch(`${site.origin}/api${route}`, {
      method,
      redirect: "manual", // never carry the password or token to another address
      headers: { ...(json && { "Content-Type": "application/json" }), ...(access && { Authorization: `Bearer ${access}` }) },
      body: json ? JSON.stringify(json) : form,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (e) {
    throw new Error(`${site.origin} didn't answer (${e.cause?.code || e.name})`);
  }
  if (res.status >= 300 && res.status < 400) throw new Error(`${site.origin} redirects to another address. Set SITE to the final one.`);
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const why = typeof data?.detail === "string" ? data.detail : res.ok ? "the answer wasn't JSON" : "";
    throw Object.assign(new Error(`${method} /api${route} failed (${res.status})${why && `: ${why}`}`), { status: res.status });
  }
  return data;
}

async function signIn() {
  access = "";
  ({ access } = await request("/auth/login/", { method: "POST", json: { username: ADMIN_USER, password: ADMIN_PASS } }));
}

/** Signs in again if the token ran out during a long run. */
async function api(route, options) {
  try { return await request(route, options); } catch (e) {
    if (e.status !== 401) throw e;
    await signIn();
    return request(route, options);
  }
}

async function caseStudies() {
  const all = [];
  for (let page = 1; ; page++) {
    const { results, next } = await api(`/admin/case-studies/?page_size=100&ordering=order&page=${page}`);
    all.push(...results);
    if (!next) return all;
  }
}

/* ---------------------------------------------------- run inside the page */
/** Declines a cookie banner, or else closes it. It never accepts. Returns what it did. */
function dismissCookies(mayHide) {
  const ABOUT = /\bcookies?\b|\bconsent\b|\bgdpr\b/i;
  const DECLINE = /^(no,? thanks|(decline|reject|refuse|deny|disagree)( all)?( (optional|non-?essential|additional|unnecessary))?( cookies)?|(i )?(do not|don.t) (accept|agree|consent)|(use |accept |allow )?(only )?(strictly )?(necessary|essential|required)( cookies)?( only)?|continue without (accepting|consent|cookies)|(alle )?ablehnen|(tout )?refuser|rechazar( todo| todas)?|rifiuta( tutto)?)$/i;
  const CLOSE = /^(close|dismiss|×|✕|✖|x)$|^(close|hide|dismiss)\b.*\b(banner|cookies?|message|notice|dialog)\b/i;
  const all = [];
  (function walk(root) {
    for (const el of root.querySelectorAll("*")) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); }
  })(document);
  const up = (el) => el.parentElement || el.getRootNode().host;
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  const text = (el) => (el.innerText || el.value || el.textContent || "").trim().replace(/\s+/g, " ");
  const floating = (el) => ["fixed", "sticky"].includes(getComputedStyle(el).position) || el.matches("dialog[open], [role=dialog], [aria-modal=true]");
  const inBanner = (el) => {
    for (let p = up(el); p && p !== document.body && p !== document.documentElement; p = up(p)) {
      const t = text(p);
      if (t.length > 4000) return false;
      if (ABOUT.test(t) || /cookie|consent/i.test(`${p.id} ${p.getAttribute("class") || ""}`)) return true;
    }
    return window !== window.top && ABOUT.test(document.body.innerText); // a banner in its own frame
  };
  const buttons = all.filter((el) => el.matches("button, [role=button], input[type=button], input[type=submit], a") && visible(el)
    && !(el.matches("a") && /^(https?|mailto|tel):/.test(el.href) && el.href.split("#")[0] !== location.href.split("#")[0]));
  for (const [what, pattern] of [["declined", DECLINE], ["closed", CLOSE]]) {
    const b = buttons.find((el) => [text(el), el.getAttribute("aria-label") || ""].some((t) => pattern.test(t.trim())) && inBanner(el));
    if (b) { b.click(); return what; }
  }
  if (!mayHide) return "";
  const banners = all.filter((el) => visible(el) && floating(el) && !el.matches("header, nav") && (
    (el.matches("iframe") && /cookie|consent/i.test(`${el.id} ${el.title} ${el.src}`))
    || (text(el).length < 4000 && ABOUT.test(text(el)) && /accept|agree|allow|got it|\bok\b|policy|preferences|settings/i.test(text(el)))));
  for (const el of banners) el.style.setProperty("display", "none", "important");
  return banners.length ? "hidden" : "";
}

/** Error pages are sometimes sent with status 200. Returns the reason, or "". */
function looksBroken() {
  const PHRASES = /page (was |could)?(n.t|not)( be)? found|^not found|\bnot found$|page (does ?n.t|does not) exist|can.t be reached|application error|client-side exception|internal server error|bad gateway|service (temporarily )?unavailable|gateway time-?out|access denied|^(403\W*)?forbidden$|account (has been |is )?suspended|(site|website|store) (is |has been )?(currently |temporarily )?(not published|unavailable|suspended|disabled)|domain (name )?(is |has )?(for sale|parked|expired)|buy this domain|error establishing a database connection|(under|down for) maintenance|just a moment|attention required|(verify|verifying|confirm)( that)? you are (a )?human|not a robot|welcome to nginx|apache2? .*default page|^index of \/|something went wrong|no such app/i;
  const CODE = /^(error\W*|http\W*)?(4\d\d|5\d\d)\W*($|error|not found|forbidden|unauthori[sz]ed|bad|internal|service|gateway|page|oops)/i;
  const clean = (s) => (s || "").trim().replace(/\s+/g, " ");
  const body = clean(document.body?.innerText);
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0; };
  const said = [document.title, ...[...document.querySelectorAll("h1, h2")].filter(shown).map((h) => h.innerText)].map(clean);
  if (body.length < 500) said.push(body);
  const bad = said.find((t) => t && (PHRASES.test(t) || CODE.test(t)));
  if (bad) return `it shows an error page ("${bad.slice(0, 80)}")`;
  if (body.length < 3 && ![...document.querySelectorAll("img, svg, canvas, video, iframe")].some(shown)) return "the page is blank";
  return "";
}

const imagesReady = () => [...document.images].every((i) => {
  const r = i.getBoundingClientRect();
  return i.complete || r.width === 0 || r.top > innerHeight || r.bottom < 0;
});

/* -------------------------------------------------------------- capture */
async function dismissAll(page, mayHide) {
  for (const frame of page.frames()) {
    const done = await frame.evaluate(dismissCookies, mayHide && frame === page.mainFrame()).catch(() => "");
    if (done) { await sleep(700); return done; }
  }
  return "";
}

/** Waits until nothing moves. Videos and carousels never stop, so it gives up after a while. */
async function settle(page) {
  await page.waitForNetworkIdle({ idleTime: 800, timeout: 15_000 }).catch(() => {});
  await Promise.race([page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => {}), sleep(8000)]);
  await page.waitForFunction(imagesReady, { timeout: 10_000 }).catch(() => {});
  await sleep(1500); // animations may start a little late
  let last = "", same = 0;
  for (const end = Date.now() + 10_000; same < 2 && Date.now() < end; await sleep(400)) {
    const now = await page.screenshot({ type: "jpeg", quality: 40, encoding: "base64" });
    same = now === last ? same + 1 : 0;
    last = now;
  }
}

/** Returns { picture, cookies } or { skip: reason }. */
async function capture(browser, url) {
  if (!/^https?:\/\//i.test(url)) return { skip: "the link isn't a web address" };
  const context = await browser.createBrowserContext(); // a fresh visitor every time
  try {
    const page = await context.newPage();
    await page.setViewport(VIEW);
    await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]); // whatever this computer uses
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    let status = 0; // of the page finally shown, also after a redirect made by a script
    page.on("response", (r) => { if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) status = r.status(); });
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45_000 });
    } catch (e) {
      return { skip: `it didn't open (${e.message.split(" at ")[0]})` };
    }
    if (status !== 200) return { skip: `it returned ${status || "no status"} instead of 200` };
    await settle(page);
    const cookies = await dismissAll(page, false);
    if (cookies) await dismissAll(page, false); // some then say "you have declined", with a button to close that
    const hidden = await dismissAll(page, true);
    if (cookies || hidden) await settle(page);
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));

    let picture;
    for (const quality of [90, 70, 45]) {
      picture = await page.screenshot({ type: "webp", quality });
      if (picture.length <= MAX_BYTES) break;
    }
    // checked last, so a page that broke or moved while waiting is caught too
    if (status !== 200) return { skip: `it moved on to a page that returned ${status}` };
    const broken = await page.evaluate(looksBroken);
    if (broken) return { skip: broken };
    if (picture.length > MAX_BYTES) return { skip: "the picture is over 8 MB" };
    return { picture, cookies: cookies || hidden };
  } catch (e) {
    return { skip: `it couldn't be captured (${e.message.split("\n")[0]})` };
  } finally {
    await context.close().catch(() => {});
  }
}

async function upload(study, picture, name) {
  const form = new FormData();
  form.append("file", new Blob([picture], { type: "image/webp" }), name);
  const { url } = await api("/admin/uploads/", { method: "POST", form });
  await api(`/admin/case-studies/${study.id}/`, { method: "PATCH", json: { image: url } });
}

/* ----------------------------------------------------------------- run */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "client";
const count = { saved: 0, uploaded: 0, skipped: 0, failed: 0 };
let browser;
try {
  await signIn();
  const all = await caseStudies();
  const todo = all.filter((c) => c.website_url && (FORCE || !c.image));
  console.log(`${site.origin}: ${all.length} client project(s), ${todo.length} to capture${UPLOAD ? "" : " (nothing will be uploaded)"}`);
  if (todo.length) {
    mkdirSync(OUT, { recursive: true });
    browser = await puppeteer.launch({ executablePath: findBrowser(), headless: true, args: ["--no-first-run", "--hide-scrollbars"] });
  }
  for (const c of todo) {
    const label = `${c.title} (${c.website_url})`;
    const { picture, cookies, skip } = await capture(browser, c.website_url);
    if (skip) { count.skipped++; console.log(`- skipped ${label}: ${skip}`); continue; }
    const name = `${site.hostname}-${c.id}-${slug(c.title)}.webp`;
    writeFileSync(path.join(OUT, name), picture);
    count.saved++;
    console.log(`✓ ${label}: ${name}, ${Math.round(picture.length / 1024)} KB${cookies ? `, cookie banner ${cookies}` : ""}`);
    if (!UPLOAD) continue;
    try {
      await upload(c, picture, name);
      count.uploaded++;
      console.log("  uploaded");
    } catch (e) {
      count.failed++;
      console.log(`✗ not uploaded: ${e.message}`);
    }
  }
  console.log(`\n${count.saved} saved, ${count.uploaded} uploaded, ${count.skipped} skipped, ${count.failed} failed.${count.saved ? ` Pictures: ${OUT}` : ""}`);
} catch (e) {
  console.error(e.message);
  count.failed++;
} finally {
  await browser?.close();
}
process.exit(count.failed ? 1 : 0); // the browser connection can otherwise keep the script open
