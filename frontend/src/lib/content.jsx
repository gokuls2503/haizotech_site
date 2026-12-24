import { createContext, useContext, useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { PAGES, resolvePage } from "../content/schema";
import { cn } from "./utils";
import { usePageContent, useSettings } from "./usePublic";

const ContentContext = createContext(null);

/** Swaps {company}, {email}… for the values in Site settings, everywhere in the content. */
function fill(value, vars) {
  if (typeof value === "string") return value.replace(/\{(\w+)\}/g, (all, k) => vars[k] ?? all);
  if (Array.isArray(value)) return value.map((v) => fill(v, vars));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fill(v, vars)]));
  return value;
}

/** Loads all page content once; pages wait for it, so original text never flashes before edited text. */
export function ContentProvider({ fallback, children }) {
  const content = usePageContent();
  const settings = useSettings();
  const s = settings.data;
  const pages = useMemo(() => {
    const vars = {
      company: s?.company_name || "HaizoTech", email: s?.email || "info@haizotech.com", phone: s?.phone || "",
      address: s?.address || "", response_time: s?.response_time || "within 24 hours",
    };
    return Object.fromEntries(PAGES.map((p) => [p.key, fill(resolvePage(p, content.data?.[p.key]), vars)]));
  }, [content.data, s]);
  if (content.isPending || settings.isPending) return fallback;
  return <ContentContext.Provider value={pages}>{children}</ContentContext.Provider>;
}

export const usePages = () => useContext(ContentContext);
export const useSection = (page, section) => useContext(ContentContext)[page].sections[section];

/** Is the page this link points to switched on? */
const pageFor = (path) => PAGES.find((p) => p.canHide && (path === p.path || path.startsWith(`${p.path}/`)));
export function isPageOn(pages, to = "") {
  const page = pageFor(to.split(/[?#]/)[0]);
  return !page || !pages[page.key].hidden;
}

/** A link set in the admin: a page on this site or another address. Nothing if it's empty or its page is off. */
export function ContentLink({ to, children, ...rest }) {
  const pages = usePages();
  const url = (to || "").trim();
  if (!url || !isPageOn(pages, url)) return null;
  if (url.startsWith("/") && !url.startsWith("//")) return <Link to={url} {...rest}>{children}</Link>;
  if (/^(mailto:|tel:|#)/i.test(url)) return <a href={url} {...rest}>{children}</a>;
  const href = /^https?:\/\//i.test(url) ? url : `https://${url.replace(/^[a-z][\w+.-]*:|^\/+/i, "")}`;
  return <a href={href} target="_blank" rel="noreferrer" {...rest}>{children}</a>;
}

/** "Title, coloured part" as used by section headings. */
export function Title({ c }) {
  if (!c.highlight) return c.title;
  return <>{c.title} <span className="text-gradient">{c.highlight}</span></>;
}

/**
 * Renders a page's movable sections in the order, and with the visibility, chosen in the admin.
 * `flush` names sections that sit right against the one above when they come first.
 */
export function Sections({ page, map, flush = [] }) {
  const { order, sections } = usePages()[page];
  return order.filter((k) => map[k] && sections[k].visible).map((k, i) => (
    // margins collapse with the section's own, and sections with nothing to show take no space
    <div key={k} className={cn("empty:hidden", i > 0 ? "mt-24" : flush.length ? !flush.includes(k) && "mt-24" : "[&>section]:mt-0")}>
      {map[k]}
    </div>
  ));
}

/** Browser tab title and search description for the current page. */
export function Seo() {
  const pages = usePages();
  const { pathname } = useLocation();
  const page = PAGES.find((p) => p.path !== "/" && (pathname === p.path || pathname.startsWith(`${p.path}/`)));
  const own = page && pages[page.key].sections.seo;
  const home = pages.home.sections.seo;
  const title = own?.title || home.title;
  const description = own?.description || home.description;
  useEffect(() => {
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  }, [title, description, pathname]);
  return null;
}
