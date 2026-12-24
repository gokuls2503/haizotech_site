import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Eye, EyeOff, Loader2, Lock, LockOpen } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { ThemeToggle } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { LockBuddy, Workspace } from "../LoginScene";

const list = { show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } } };
const item = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 200, damping: 20 } } };

const FROM = "hz_login_from";
const GOOGLE_ERRORS = {
  unknown: "That Google account isn't on the team. Ask an admin to add its email address.",
  cancelled: "Google sign-in was cancelled.",
  expired: "Google sign-in expired. Try again.",
  off: "Google sign-in isn't set up yet.",
  failed: "Google sign-in didn't work. Try again.",
};

const GoogleMark = () => (
  <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
    <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
    <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
    <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
  </svg>
);

export default function Login() {
  const { user, login, finishGoogle } = useAuth();
  const [params, setParams] = useSearchParams();
  const result = params.get("google");
  const finishing = useRef(false);
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ username: "", password: "" });
  const [show, setShow] = useState(false);
  const [error, setError] = useState(result && result !== "ok" ? GOOGLE_ERRORS[result] || GOOGLE_ERRORS.failed : "");
  const [busy, setBusy] = useState(false);
  const [field, setField] = useState(null);
  const [unlocked, setUnlocked] = useState(false);
  const reduce = useReducedMotion();
  const target = loc.state?.from || "/admin";

  const { data: options, isPending } = useQuery({ queryKey: ["login-options"], queryFn: () => api("/auth/options/", { auth: false }) });
  const google = !!options?.google;
  const password = options?.password !== false;

  useEffect(() => {
    if (result !== "ok" || finishing.current) return;
    finishing.current = true;
    finishGoogle().catch(() => {
      setError(GOOGLE_ERRORS.expired);
      setParams({}, { replace: true });
    });
  }, [result, finishGoogle, setParams]);

  // the lock opens before the page changes
  useEffect(() => {
    if (!unlocked) return;
    const t = setTimeout(() => nav(target, { replace: true }), reduce ? 0 : 750);
    return () => clearTimeout(t);
  }, [unlocked, nav, target, reduce]);

  // Leaving for Google drops router state, so the page to return to waits in sessionStorage.
  if (user && !busy && !unlocked) return <Navigate to={loc.state?.from || (result === "ok" && sessionStorage.getItem(FROM)) || "/admin"} replace />;

  const startGoogle = () => {
    sessionStorage.setItem(FROM, loc.state?.from || "/admin");
    window.location.assign(`${import.meta.env.VITE_API_BASE || "/api"}/auth/google/start/`);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form.username.trim(), form.password);
      setUnlocked(true);
    } catch (err) {
      setError(err.status === 429 ? "Too many attempts. Try again later." : err.status === 403 ? err.message : "Email or password is incorrect.");
    } finally {
      setBusy(false);
    }
  };

  const mood = unlocked ? "open" : error ? "error" : busy || result === "ok" ? "waiting" : field === "p" ? (show ? "peeking" : "hiding") : field === "u" ? "reading" : "idle";
  const watch = (name) => ({ onFocus: () => setField(name), onBlur: () => setField(null) });
  // the lock stops frowning as soon as something is corrected
  const type = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setError(""); };

  return (
    <div className="relative isolate grid min-h-screen place-items-center overflow-hidden p-4">
      <div className="grid-bg absolute inset-0" />
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>
      <div aria-hidden className="absolute left-1/2 top-1/3 h-[500px] w-[500px] -translate-x-1/2"><div className="drift h-full w-full rounded-full bg-brand/25 blur-[130px]" /></div>
      <div aria-hidden className="drift drift-b absolute -bottom-40 -left-32 h-[460px] w-[460px] bg-[radial-gradient(circle,rgb(99_102_241/0.22),transparent_65%)]" />
      <Workspace still={reduce} open={unlocked} />
      <motion.div className="relative w-full max-w-sm py-3" animate={unlocked && !reduce ? { opacity: 0, scale: 1.06 } : { opacity: 1, scale: 1 }} transition={{ delay: unlocked ? 0.5 : 0, duration: 0.25 }}>
        <motion.div className="mb-4 flex flex-col items-center" initial={reduce ? false : "hidden"} animate="show" variants={list}>
          <motion.img src="/logo.svg" alt="HaizoTech" className="h-10" variants={{ hidden: { opacity: 0, scale: 0.4, rotate: -120 }, show: { opacity: 1, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 140, damping: 14 } } }} />
          <motion.h1 variants={item} className="mt-4 text-2xl font-bold">Team sign in</motion.h1>
          <motion.p variants={item} className="mt-1 text-sm text-slate-400">Projects, CRM and website content</motion.p>
        </motion.div>
        <motion.div initial={reduce ? false : { opacity: 0, y: 40, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 120, damping: 17, delay: 0.2 }}>
        <motion.div animate={error && !reduce ? { x: [0, -10, 9, -6, 4, 0] } : { x: 0 }} transition={{ duration: 0.45 }}>
        <motion.div className="flex justify-center" initial={reduce ? false : { y: 70 }} animate={{ y: 0 }} transition={{ type: "spring", stiffness: 150, damping: 12, delay: 0.65 }}>
          <LockBuddy mood={mood} still={reduce} look={Math.min(1, form.username.length / 14 - 1)} />
        </motion.div>
        <div className="card relative -mt-2 space-y-4 bg-panel p-6">
          {error && <motion.p role="alert" initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="rounded-lg bg-rose/10 px-3 py-2 text-sm text-rose">{error}</motion.p>}
          {result === "ok" || isPending ? (
            <p role="status" className="flex items-center justify-center gap-2 py-6 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin" /> {result === "ok" ? "Signing you in" : "Loading"}</p>
          ) : (<>
          {google && (
            <button type="button" onClick={startGoogle} className="btn-ghost w-full"><GoogleMark /> Continue with Google</button>
          )}
          {google && password && (
            <div className="flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
          )}
          {password && <motion.form onSubmit={submit} className="space-y-4" initial={reduce ? false : "hidden"} animate="show" variants={list}>
          <motion.div variants={item} className="field-glow" {...watch("u")}>
            <label className="label" htmlFor="u">Email or username</label>
            <input id="u" className="input py-2.5" autoComplete="username" autoFocus required value={form.username} onChange={type("username")} />
          </motion.div>
          <motion.div variants={item} className="field-glow" {...watch("p")}>
            <label className="label" htmlFor="p">Password</label>
            <div className="relative">
              <input id="p" type={show ? "text" : "password"} className="input py-2.5 pr-10" autoComplete="current-password" required value={form.password} onChange={type("password")} />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-white" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </motion.div>
          <motion.div variants={item}>
            <button type="submit" className={cn("btn-primary cta-shine group relative w-full overflow-hidden", unlocked && "!bg-[#047857] !opacity-100")} disabled={busy || unlocked}>
              {unlocked ? <LockOpen className="h-4 w-4" /> : busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />} {unlocked ? "Welcome back" : "Sign in"}
            </button>
          </motion.div>
          </motion.form>}
          </>)}
        </div>
        </motion.div>
        </motion.div>
        {password && <p className="mt-6 text-center text-xs text-slate-500">Forgot your password? Ask an admin to reset it.</p>}
      </motion.div>
    </div>
  );
}
