// The shop assistant's calls to the server and its browser storage.
// - localStorage "assistantChat": the conversation, shared by all pages.
// - localStorage "userInfo": the health profile (age, gender, height, weight,
//   goal, activity).
// - sessionStorage "assistantList": the last product list that the assistant
//   put on the shop list (see Product.js).
import { api } from "../../utils/api";
import { isTokenValid } from "../../utils/auth";

export const ASSISTANT_LIST_EVENT = "assistant-list";
export const ASSISTANT_ASK_EVENT = "assistant-ask";
export const CART_CHANGED_EVENT = "cart-changed";
export const ASSISTANT_RESET_EVENT = "assistant-reset";

const CHAT_KEY = "assistantChat";
const PROFILE_KEY = "userInfo";
const LIST_KEY = "assistantList";
const OPEN_KEY = "assistantOpen";
const MAX_STORED = 40;
const MAX_SENT = 20;

const readJson = (storage, key, fallback) => {
  try {
    const value = JSON.parse(storage.getItem(key));
    return value ?? fallback;
  } catch (error) {
    return fallback;
  }
};

const writeJson = (storage, key, value) => {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Could not save ${key}`, error);
  }
};

export const loadChat = () => {
  const chat = readJson(localStorage, CHAT_KEY, []);
  return Array.isArray(chat) ? chat.filter((m) => m && typeof m.content === "string") : [];
};
export const saveChat = (messages) => writeJson(localStorage, CHAT_KEY, messages.slice(-MAX_STORED));
export const clearChat = () => localStorage.removeItem(CHAT_KEY);

export const loadProfile = () => {
  const p = readJson(localStorage, PROFILE_KEY, null);
  return p && typeof p === "object" ? p : null;
};
export const saveProfile = (profile) => writeJson(localStorage, PROFILE_KEY, profile);

export const loadList = () => {
  const list = readJson(sessionStorage, LIST_KEY, null);
  return list && Array.isArray(list.products) ? list : null;
};
export const saveList = (list) => {
  writeJson(sessionStorage, LIST_KEY, list);
  window.dispatchEvent(new CustomEvent(ASSISTANT_LIST_EVENT, { detail: list }));
};
export const clearList = () => {
  sessionStorage.removeItem(LIST_KEY);
  window.dispatchEvent(new CustomEvent(ASSISTANT_LIST_EVENT, { detail: null }));
};

// Logout (Header.js) calls this. The chat and the assistant's list can tell
// about the cart, so the next person on this browser must not see them.
// Header.js removes the profile ("userInfo") with its other keys.
export const clearAssistantData = () => {
  clearChat();
  clearList();
  window.dispatchEvent(new Event(ASSISTANT_RESET_EVENT));
};

export const loadOpen = () => sessionStorage.getItem(OPEN_KEY) === "true";
export const saveOpen = (open) => sessionStorage.setItem(OPEN_KEY, open ? "true" : "false");

// Pages call these: after a change of the cart, and to ask the assistant a
// question from a button on the page.
export const notifyCartChanged = () => window.dispatchEvent(new Event(CART_CHANGED_EVENT));
export const askFromPage = (text) => window.dispatchEvent(new CustomEvent(ASSISTANT_ASK_EVENT, { detail: { text } }));

export const canSeeCart = () => isTokenValid();

// One chat turn. The server answers within 60 s, in lang ("en" or "vi", the
// shop's language: i18n/language.js).
export async function askAssistant({ messages, page, profile, lang }) {
  const response = await api.post(
    "/api/assistant",
    {
      messages: messages.slice(-MAX_SENT).map(({ role, content }) => ({ role, content })),
      page,
      profile,
      lang,
    },
    { timeout: 65000 }
  );
  return response.data;
}

export async function fetchTargets(profile, lang) {
  const response = await api.post("/api/assistant/targets", { profile, lang });
  return response.data;
}

export async function fetchCartSummary(profile, lang) {
  const response = await api.post("/api/assistant/cart-summary", { profile, lang });
  return response.data;
}
