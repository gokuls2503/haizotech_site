// Small fetch wrapper: JSON in/out, JWT with silent refresh, readable errors.

const BASE = import.meta.env.VITE_API_BASE || "/api";
const ACCESS = "hz_access";
const REFRESH = "hz_refresh";

export const tokens = {
  get access() { return localStorage.getItem(ACCESS); },
  get refresh() { return localStorage.getItem(REFRESH); },
  set({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS, access);
    if (refresh) localStorage.setItem(REFRESH, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS);
    localStorage.removeItem(REFRESH);
  },
};

export class ApiError extends Error {
  constructor(status, data) {
    super(ApiError.message(data) || `Request failed (${status})`);
    this.status = status;
    this.data = data;
  }
  static message(data) {
    if (!data) return "";
    if (typeof data === "string") return data;
    if (data.detail) return data.detail;
    const first = Object.entries(data)[0];
    if (!first) return "";
    const [field, val] = first;
    const msg = Array.isArray(val) ? val[0] : val;
    if (msg && typeof msg === "object") return ApiError.message(msg); // the problem is inside a nested form
    return field === "non_field_errors" ? msg : `${field.replace(/_/g, " ")}: ${msg}`;
  }
}

let refreshing = null;
async function refreshAccess() {
  if (!tokens.refresh) return false;
  refreshing ??= fetch(`${BASE}/auth/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: tokens.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false;
      tokens.set(await r.json());
      return true;
    })
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function api(path, { method = "GET", body, auth = true, params, retry = true } = {}) {
  let url = `${BASE}${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
    ).toString();
    if (qs) url += (url.includes("?") ? "&" : "?") + qs;
  }
  const headers = {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (auth && tokens.access) headers.Authorization = `Bearer ${tokens.access}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (res.status === 401 && auth && retry && (await refreshAccess())) {
    return api(path, { method, body, auth, params, retry: false });
  }
  if (res.status === 401 && auth) {
    tokens.clear();
    window.dispatchEvent(new Event("hz:logout"));
  }
  if (res.status === 204) return null;
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : await res.text();
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const publicApi = (path, opts = {}) => api(`/public${path}`, { ...opts, auth: false });
export const adminApi = (path, opts = {}) => api(`/admin${path}`, opts);
