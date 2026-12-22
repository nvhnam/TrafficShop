// Single source for the backend base URL and the shared axios instance.
// - `api` adds the Bearer token to every request and, on a 401, clears the
//   stored auth (clearAuth notifies useStoredUser consumers), then rethrows.
// - Cookie-session calls (`/profile`, `/logout`) keep using
//   `fetch(`${API_URL}/...`)`, because they need `credentials: "include"`.
import axios from "axios";
import { authHeaders, clearAuth } from "./auth";

const PORT = process.env.REACT_APP_PORT;
export const API_URL = process.env.REACT_APP_URL || `http://localhost:${PORT}`;

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: false,
});

// `/auth/*` (login, register) never needs a Bearer token, and its 401 means
// "bad credentials", not "session expired".
const isAuthRoute = (url = "") => url.startsWith("/auth/");

api.interceptors.request.use((config) => {
  const auth = authHeaders();
  if (
    auth.Authorization &&
    !isAuthRoute(config.url) &&
    !config.headers.has("Authorization")
  ) {
    config.headers.set("Authorization", auth.Authorization);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const sent = error?.config?.headers?.get?.("Authorization");
    // Clear only if the rejected request carried the token we still hold, so a
    // late 401 for an outdated token can't wipe a freshly re-issued one.
    if (
      error?.response?.status === 401 &&
      sent &&
      sent === authHeaders().Authorization
    ) {
      clearAuth();
    }
    return Promise.reject(error);
  }
);
