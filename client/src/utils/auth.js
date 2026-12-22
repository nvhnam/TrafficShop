// Minimal auth helpers over localStorage (`token`, `user`).
// Every writer of `user`/`token` must call notifyAuthChanged() afterwards so
// components using useStoredUser() re-render (same tab). Other tabs are
// covered by the browser's "storage" event.
import { useEffect, useState } from "react";
import { jwtDecode } from "jwt-decode";

export const AUTH_CHANGED_EVENT = "auth-changed";

export const getStoredUser = () => {
  try {
    const user = JSON.parse(localStorage.getItem("user"));
    return user && user.user_id ? user : null;
  } catch (e) {
    return null;
  }
};

export const getToken = () => localStorage.getItem("token") || null;

// True when a token exists and its `exp` (seconds) is still in the future.
export const isTokenValid = () => {
  const token = getToken();
  if (!token) return false;
  try {
    const { exp } = jwtDecode(token);
    return typeof exp === "number" && exp * 1000 > Date.now();
  } catch (e) {
    return false;
  }
};

export const authHeaders = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const notifyAuthChanged = () => {
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
};

export const clearAuth = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  notifyAuthChanged();
};

// Reactive getStoredUser(): re-renders on notifyAuthChanged() (same tab) and
// on "storage" events (other tabs).
export const useStoredUser = () => {
  const [user, setUser] = useState(getStoredUser);

  useEffect(() => {
    const update = () => setUser(getStoredUser());
    window.addEventListener(AUTH_CHANGED_EVENT, update);
    window.addEventListener("storage", update);
    // Catch a write that happened between the first render and this effect.
    update();
    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return user;
};
