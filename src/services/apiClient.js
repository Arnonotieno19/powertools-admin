import { useAuthStore } from "@/store/authStore";

const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
const productionApiUrl = configuredApiBaseUrl
  ? new URL(configuredApiBaseUrl)
  : null;
const localApiHosts = ["localhost", "127.0.0.1", "::1", "0.0.0.0"];
if (
  process.env.NODE_ENV === "production" &&
  (!productionApiUrl ||
    productionApiUrl.protocol !== "https:" ||
    localApiHosts.includes(productionApiUrl.hostname) ||
    productionApiUrl.hostname.endsWith(".localhost"))
) {
  throw new Error(
    "Set NEXT_PUBLIC_API_BASE_URL to the public HTTPS production API before building.",
  );
}
export const API_BASE_URL = (
  configuredApiBaseUrl || "http://localhost:50090/api/v1"
).replace(/\/+$/, "");

let unauthorizedRedirectStarted = false;
let sessionValidationRequest = null;

function waitForAuthHydration() {
  if (typeof window === "undefined" || useAuthStore.getState().hasHydrated) {
    return Promise.resolve(true);
  }

  return new Promise((resolve) => {
    let unsubscribe = () => {};
    const timeout = window.setTimeout(() => {
      unsubscribe();
      resolve(false);
    }, 5000);
    unsubscribe = useAuthStore.subscribe((state) => {
      if (state.hasHydrated) {
        window.clearTimeout(timeout);
        unsubscribe();
        resolve(true);
      }
    });
  });
}

async function validateCurrentSession(token) {
  if (!token) return false;
  if (!sessionValidationRequest) {
    sessionValidationRequest = fetch(`${API_BASE_URL}/auth/me`, {
      method: "GET",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    })
      .then((response) => response.status === 401 ? false : true)
      .catch(() => null)
      .finally(() => { sessionValidationRequest = null; });
  }
  return sessionValidationRequest;
}

async function handleUnauthorized(token, endpoint) {
  if (typeof window === "undefined" || unauthorizedRedirectStarted) return;
  if (!token) {
    if (useAuthStore.getState().isAuthenticated) invalidateSession();
    return;
  }
  if (!endpoint?.startsWith("/auth/me") && await validateCurrentSession(token) !== false) return;
  invalidateSession();
}

function invalidateSession() {
  if (typeof window === "undefined" || unauthorizedRedirectStarted) return;
  const currentPath = `${window.location.pathname}${window.location.search}`;
  if (window.location.pathname === "/login") return;

  unauthorizedRedirectStarted = true;
  useAuthStore.getState().logout({ sessionExpired: true });
  const redirect = encodeURIComponent(currentPath);
  window.location.replace(`/login?reason=session-expired&redirect=${redirect}`);
}

async function parseResponse(response) {
  const contentType = response.headers.get("content-type");
  let data = null;
  if (response.status !== 204) {
    data = contentType?.includes("application/json")
      ? await response.json()
      : await response.text();
  }
  if (!response.ok) {
    const error = new Error(
      data?.message ||
        data?.error ||
        `Request failed with status ${response.status}`,
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export async function apiFetch(
  endpoint,
  { method = "GET", body, headers = {}, auth = true, signal, ...options } = {},
) {
  if (auth && !(await waitForAuthHydration())) {
    const error = new Error("Your admin session is still loading. Please retry.");
    error.code = "AUTH_NOT_READY";
    throw error;
  }
  const token = auth ? useAuthStore.getState().accessToken : null;
  const requestHeaders = { Accept: "application/json", ...headers };
  if (body && !(body instanceof FormData))
    requestHeaders["Content-Type"] = "application/json";
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers: requestHeaders,
    body:
      body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    signal,
    ...options,
  });
  if (response.status === 401) await handleUnauthorized(token, endpoint);
  return parseResponse(response);
}

export async function apiFetchBlob(
  endpoint,
  { headers = {}, auth = true, ...options } = {},
) {
  if (auth && !(await waitForAuthHydration())) {
    const error = new Error("Your admin session is still loading. Please retry.");
    error.code = "AUTH_NOT_READY";
    throw error;
  }
  const token = auth ? useAuthStore.getState().accessToken : null;
  const requestHeaders = { Accept: "application/octet-stream", ...headers };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    method: "GET",
    headers: requestHeaders,
  });
  if (response.status === 401) await handleUnauthorized(token, endpoint);
  if (!response.ok) await parseResponse(response);
  return response.blob();
}

export const api = {
  get: (endpoint, options = {}) =>
    apiFetch(endpoint, { ...options, method: "GET" }),
  post: (endpoint, body, options = {}) =>
    apiFetch(endpoint, { ...options, method: "POST", body }),
  put: (endpoint, body, options = {}) =>
    apiFetch(endpoint, { ...options, method: "PUT", body }),
  patch: (endpoint, body, options = {}) =>
    apiFetch(endpoint, { ...options, method: "PATCH", body }),
  delete: (endpoint, options = {}) =>
    apiFetch(endpoint, { ...options, method: "DELETE" }),
};
