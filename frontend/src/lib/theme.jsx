import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { cn } from "./utils";

// Only written when the visitor uses the switch. The older "hz_theme" was saved on every visit, so it is ignored.
const KEY = "hz_theme_choice";
const ThemeContext = createContext({ theme: "light", toggle: () => {} });

function initialTheme() {
  // index.html sets the class before React loads (no flash); read it back here.
  if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) return "dark";
  return "light";
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f6f8fc" : "#05070f");
  }, [theme]);

  const toggle = useCallback(() => {
    const root = document.documentElement;
    root.classList.add("theme-anim");
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    window.setTimeout(() => root.classList.remove("theme-anim"), 350);
  }, [theme]);
  return <ThemeContext.Provider value={{ theme, setTheme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

export function ThemeToggle({ className, withLabel = false }) {
  const { theme, toggle } = useTheme();
  const isLight = theme === "light";
  const label = isLight ? "Switch to dark theme" : "Switch to light theme";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-lg border border-line text-slate-300 transition hover:border-line-strong hover:bg-white/[0.05] hover:text-white",
        withLabel ? "px-3 py-2 text-xs" : "h-9 w-9",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={{ y: -14, opacity: 0, rotate: -90 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: 14, opacity: 0, rotate: 90 }}
          transition={{ duration: 0.2 }}
          className="grid place-items-center"
        >
          {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </motion.span>
      </AnimatePresence>
      {withLabel && <span>{isLight ? "Dark" : "Light"}</span>}
    </button>
  );
}
