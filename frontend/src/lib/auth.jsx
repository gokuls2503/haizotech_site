import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, tokens } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokens.access);
  const qc = useQueryClient();

  const loadMe = useCallback(async () => {
    try {
      setUser(await api("/auth/me/"));
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tokens.access) loadMe();
    const onLogout = () => { setUser(null); qc.clear(); };
    window.addEventListener("hz:logout", onLogout);
    return () => window.removeEventListener("hz:logout", onLogout);
  }, [loadMe, qc]);

  const login = async (username, password) => {
    const t = await api("/auth/login/", { method: "POST", body: { username, password }, auth: false });
    tokens.set(t);
    await loadMe();
  };

  // Last step of Google sign-in: the server remembers who just came back from Google.
  const finishGoogle = useCallback(async () => {
    tokens.set(await api("/auth/google/finish/", { method: "POST", auth: false }));
    await loadMe();
  }, [loadMe]);

  const logout = async () => {
    const refresh = tokens.refresh;
    tokens.clear();
    setUser(null);
    qc.clear();
    if (refresh) api("/auth/logout/", { method: "POST", body: { refresh }, auth: false }).catch(() => {});
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, finishGoogle, logout, reload: loadMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
