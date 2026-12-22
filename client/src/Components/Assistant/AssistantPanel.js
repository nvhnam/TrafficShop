// The shop assistant.
// One floating panel on the product list, the product page and the cart, with
// one conversation. The server answers with the store's own data and rules
// (server/routes/assistant-r.js) and can put a filtered list on the shop page.
// It answers in the shop's language (the switch in the top bar), and says so
// with a flag under its name.
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStoredUser } from "../../utils/auth";
import {
  ASSISTANT_ASK_EVENT,
  ASSISTANT_RESET_EVENT,
  CART_CHANGED_EVENT,
  askAssistant,
  canSeeCart,
  clearChat,
  fetchCartSummary,
  fetchTargets,
  loadChat,
  loadOpen,
  loadProfile,
  saveChat,
  saveList,
  saveOpen,
  saveProfile,
} from "./assistantApi";
import Flag from "../../i18n/Flag";
import { STRINGS } from "../../i18n/strings";
import { formatWhole, groupLabel, translate, useLanguage } from "../../i18n/language";
import "./AssistantPanel.css";

// The values the server reads; the texts are goal.*, activity.*, ask.* and
// tool.* in i18n/strings.js.
const GOALS = ["loseWeight", "gainWeight", "maintainWeight", "none"];

const ACTIVITIES = ["sedentary", "light", "moderate", "active"];

const SUGGESTIONS = {
  list: ["ask.fitsGoal", "ask.snacks", "ask.drinks"],
  product: ["ask.goodChoice", "ask.whyColours", "ask.alternative"],
  cart: ["ask.cartLook", "ask.swap"],
  other: ["ask.whatCanYouDo"],
};

const toolText = (tool, t) => (STRINGS.en[`tool.${tool}`] ? t(`tool.${tool}`) : tool);

const range = (target, lang, t) =>
  target.min === target.max
    ? `${formatWhole(target.min, lang)} kcal`
    : t("ta.range", { min: formatWhole(target.min, lang), max: formatWhole(target.max, lang) });

// Goals may be saved as "Lose weight" or as "loseWeight".
const goalOf = (value) => {
  const key = String(value ?? "").replace(/\s+/g, "").toLowerCase();
  const found = GOALS.find((v) => v.toLowerCase() === key);
  return found ?? "none";
};

const formFrom = (saved) => ({
  age: saved?.age ?? "",
  gender: String(saved?.gender ?? "").toLowerCase() === "female" ? "female" : "male",
  height: saved?.height ?? "",
  weight: saved?.weight ?? "",
  goal: goalOf(saved?.goal),
  activity: ACTIVITIES.includes(saved?.activity) ? saved.activity : "sedentary",
});

function subtitleOf(page, lang, t) {
  if (page?.type === "product") return t("ta.about", { name: page.productName || t("ta.thisProduct") });
  if (page?.type === "cart") return t("ta.yourCart");
  if (page?.type === "list") {
    return page.category && page.category !== "All" && page.category !== "Category"
      ? t("ta.shopListOf", { category: groupLabel(page.category, lang) })
      : t("ta.shopList");
  }
  return "TrafficShop";
}

// A message keeps the language it was written in; its labels follow the shop.
function Message({ message, pageType, onOpenList, lang, t }) {
  if (message.role === "user") return <div className="ta-msg ta-user">{message.content}</div>;
  const meta = message.meta ?? {};
  const label = meta.source === "template" ? t("ta.labelTemplate") : meta.checkOk ? t("ta.labelChecked") : t("ta.labelHow");
  return (
    <div className="ta-msg ta-assistant">
      {meta.note && <p className="ta-note">{meta.note}</p>}
      <div className="ta-text">{message.content}</div>
      {meta.list && (
        <div className="ta-list">
          <span>
            <i className="fa-solid fa-list-check" />{" "}
            {t(meta.list.total === 1 ? "ta.onListOne" : "ta.onList", { text: meta.list.texts?.[lang] ?? meta.list.text, count: formatWhole(meta.list.total, lang) })}
          </span>
          {pageType !== "list" && (
            <button type="button" onClick={onOpenList}>
              {t("ta.openList")}
            </button>
          )}
        </div>
      )}
      {!meta.error && (
        <details className="ta-meta">
          <summary>
            {meta.checkOk && <i className="fa-solid fa-circle-check" />} {label}
          </summary>
          <ul>
            {(meta.tools ?? []).map((tool, i) => (
              <li key={`${tool}-${i}`}>{toolText(tool, t)}</li>
            ))}
            {meta.source === "model" && (
              <li>
                {t("ta.compared")}
                {meta.drafts > 1 ? t("ta.redrafted") : ""}.
              </li>
            )}
            {meta.source === "template" && <li>{t("ta.writtenFromData")}</li>}
          </ul>
        </details>
      )}
    </div>
  );
}

export default function AssistantPanel({ page }) {
  const navigate = useNavigate();
  const user = useStoredUser();
  const loggedIn = Boolean(user) && canSeeCart();
  const pageType = SUGGESTIONS[page?.type] ? page.type : "other";
  const { lang, t } = useLanguage();

  const [open, setOpen] = useState(loadOpen);
  const [messages, setMessages] = useState(loadChat);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [profile, setProfile] = useState(loadProfile);
  const [form, setForm] = useState(() => formFrom(loadProfile()));
  const [showProfile, setShowProfile] = useState(false);
  const [targets, setTargets] = useState(null);
  const [cart, setCart] = useState(null);

  const listRef = useRef(null);
  const sendingRef = useRef(false);
  const generationRef = useRef(0); // goes up at logout, to drop late answers
  const messagesRef = useRef(messages);
  const pageRef = useRef(page);
  const profileRef = useRef(profile);
  const langRef = useRef(lang);
  messagesRef.current = messages;
  pageRef.current = page;
  profileRef.current = profile;
  langRef.current = lang;

  useEffect(() => saveOpen(open), [open]);

  // On wide screens the open panel docks at the right and the page moves left
  // of it (AssistantPanel.css), so the panel does not cover the shop.
  useEffect(() => {
    document.body.classList.toggle("ta-open", open);
    return () => document.body.classList.remove("ta-open");
  }, [open]);

  // The daily target, computed by the server from the profile. Its texts are
  // in the shop's language, so a change of language fetches it again.
  useEffect(() => {
    if (!profile) {
      setTargets(null);
      return undefined;
    }
    let ignore = false;
    fetchTargets(profile, lang)
      .then((result) => !ignore && setTargets(result))
      .catch(() => !ignore && setTargets(null));
    return () => {
      ignore = true;
    };
  }, [profile, lang]);

  // The cart, rated by the server, whenever it changes.
  const refreshCart = useCallback(() => {
    if (!loggedIn) {
      setCart(null);
      return;
    }
    fetchCartSummary(profile, lang)
      .then(setCart)
      .catch(() => setCart(null));
  }, [loggedIn, profile, lang]);

  useEffect(() => {
    refreshCart();
    window.addEventListener(CART_CHANGED_EVENT, refreshCart);
    return () => window.removeEventListener(CART_CHANGED_EVENT, refreshCart);
  }, [refreshCart]);

  // Keep the newest message in view. The status line above the messages grows
  // when the target and the cart arrive, so scroll again then.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open, sending, targets, cart]);

  const send = useCallback(async (text) => {
    const content = String(text ?? "").trim();
    if (!content || sendingRef.current) return;
    const generation = generationRef.current;
    sendingRef.current = true;
    setSending(true);
    const asked = [...messagesRef.current, { role: "user", content }];
    setMessages(asked);
    saveChat(asked);
    setInput("");
    let reply;
    try {
      const out = await askAssistant({
        messages: asked,
        page: pageRef.current,
        profile: profileRef.current,
        lang: langRef.current,
      });
      if (generation !== generationRef.current) return;
      const show = (out.actions ?? []).find((a) => a.type === "show_products");
      if (show) {
        saveList({
          text: show.text,
          texts: show.texts,
          total: show.total,
          query: show.query,
          products: show.products,
          at: Date.now(),
        });
      }
      if (out.targets?.ok) setTargets(out.targets);
      reply = {
        role: "assistant",
        content: out.reply,
        meta: {
          source: out.source,
          note: out.note,
          checkOk: out.check?.ok ?? null,
          drafts: out.check?.drafts ?? 0,
          tools: (out.tools ?? []).map((step) => step.tool),
          list: show ? { text: show.text, texts: show.texts, total: show.total } : null,
        },
      };
    } catch (error) {
      if (generation !== generationRef.current) return;
      reply = { role: "assistant", content: translate(langRef.current, "ta.error"), meta: { error: true } };
    }
    const answered = [...asked, reply];
    setMessages(answered);
    saveChat(answered);
    sendingRef.current = false;
    setSending(false);
  }, []);

  // Buttons on the pages ask questions through an event (askFromPage).
  useEffect(() => {
    const onAsk = (event) => {
      setOpen(true);
      send(event.detail?.text);
    };
    window.addEventListener(ASSISTANT_ASK_EVENT, onAsk);
    return () => window.removeEventListener(ASSISTANT_ASK_EVENT, onAsk);
  }, [send]);

  // Logout clears the assistant's data (clearAssistantData). Forget it here
  // too, and drop an answer that is still on its way.
  useEffect(() => {
    const onReset = () => {
      generationRef.current += 1;
      sendingRef.current = false;
      setSending(false);
      setMessages([]);
      const p = loadProfile();
      setProfile(p);
      setForm(formFrom(p));
      setShowProfile(false);
    };
    window.addEventListener(ASSISTANT_RESET_EVENT, onReset);
    return () => window.removeEventListener(ASSISTANT_RESET_EVENT, onReset);
  }, []);

  const onSaveProfile = (event) => {
    event.preventDefault();
    const p = {
      age: Number(form.age),
      gender: form.gender,
      height: Number(form.height),
      weight: Number(form.weight),
      goal: form.goal,
      activity: form.activity,
    };
    saveProfile(p);
    setProfile(p);
    setShowProfile(false);
  };

  const onClear = () => {
    clearChat();
    setMessages([]);
  };

  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm((f) => ({ ...f, [name]: event.target.value })),
  });

  if (!open) {
    return (
      <button type="button" className="ta-launcher" onClick={() => setOpen(true)}>
        <i className="fa-solid fa-robot" aria-hidden="true" /> <span>{t("ta.name")}</span>
      </button>
    );
  }

  return (
    <section className="ta-panel" aria-label={t("ta.name")}>
      <header className="ta-header">
        <div className="ta-title">
          <div>
            <strong>{t("ta.name")}</strong>
            <small>{subtitleOf(page, lang, t)}</small>
            <span className="ta-lang" title={t("ta.answeringHint")}>
              <Flag code={lang} width={18} />
              <span>{t("ta.answering")}</span>
            </span>
          </div>
          <div className="ta-header-buttons">
            <button
              type="button"
              title={t("ta.profileButton")}
              aria-label={t("ta.profileButton")}
              className="ta-profile-button"
              aria-expanded={showProfile}
              onClick={() => setShowProfile((s) => !s)}
            >
              <i className="fa-solid fa-heart-pulse" aria-hidden="true" />
              <span>{t("ta.profileButton")}</span>
            </button>
            <button type="button" title={t("ta.close")} aria-label={t("ta.close")} onClick={() => setOpen(false)}>
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="ta-status">
          {targets?.ok ? (
            <span>
              {t("ta.dailyTarget")} <b>{range(targets, lang, t)}</b>
            </span>
          ) : (
            <button type="button" className="ta-link" onClick={() => setShowProfile(true)}>
              {targets?.message ? t("ta.completeProfile") : t("ta.setProfile")}
            </button>
          )}
          {loggedIn && cart && (
            <span>
              {t("ta.cart")} <b>{formatWhole(cart.energyOfPacksKcal, lang)} kcal</b>
              {cart.shareOfDailyMaximumPercent != null
                ? t("ta.cartShare", { percent: cart.shareOfDailyMaximumPercent })
                : ""}
            </span>
          )}
        </div>
      </header>

      {showProfile && (
        <form className="ta-profile" onSubmit={onSaveProfile}>
          <label>
            {t("ta.age")}
            <input type="number" min="18" max="100" required {...field("age")} />
          </label>
          <label>
            {t("ta.gender")}
            <select {...field("gender")}>
              <option value="male">{t("ta.male")}</option>
              <option value="female">{t("ta.female")}</option>
            </select>
          </label>
          <label>
            {t("ta.height")}
            <input type="number" min="120" max="230" required {...field("height")} />
          </label>
          <label>
            {t("ta.weight")}
            <input type="number" min="30" max="250" step="0.1" required {...field("weight")} />
          </label>
          <label>
            {t("ta.goal")}
            <select {...field("goal")}>
              {GOALS.map((v) => (
                <option key={v} value={v}>
                  {t(`goal.${v}`)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("ta.activity")}
            <select {...field("activity")}>
              {ACTIVITIES.map((v) => (
                <option key={v} value={v}>
                  {t(`activity.${v}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="ta-profile-actions">
            <span>{t("ta.savedLocally")}</span>
            <button type="submit" className="ts-btn">
              {t("ta.save")}
            </button>
          </div>
        </form>
      )}

      {!showProfile && targets && (
        <details className="ta-targets">
          <summary>{targets.ok ? t("ta.howComputed") : targets.message}</summary>
          {targets.ok && (
            <ul>
              {targets.trace.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          )}
        </details>
      )}

      <div className="ta-messages" ref={listRef} role="log" aria-live="polite">
        {messages.length === 0 && (
          <div className="ta-welcome">
            {t("ta.welcome")}
            {!profile && t("ta.welcomeProfile")}
          </div>
        )}
        {messages.map((m, i) => (
          <Message
            key={i}
            message={m}
            pageType={pageType}
            onOpenList={() => navigate("/product-list")}
            lang={lang}
            t={t}
          />
        ))}
        {sending && <div className="ta-msg ta-assistant ta-typing">{t("ta.typing")}</div>}
      </div>

      <div className="ta-chips">
        {SUGGESTIONS[pageType].map((key) => (
          <button key={key} type="button" disabled={sending} onClick={() => send(t(key))}>
            {t(key)}
          </button>
        ))}
      </div>

      <form
        className="ta-input"
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={t("ta.placeholder")}
          aria-label={t("ta.placeholder")}
          maxLength={2000}
          disabled={sending}
        />
        <button type="submit" disabled={sending || !input.trim()} aria-label={t("ta.send")}>
          <i className="fa-solid fa-paper-plane" aria-hidden="true" />
        </button>
      </form>
      <div className="ta-footer">
        <button type="button" className="ta-link" onClick={onClear}>
          {t("ta.clear")}
        </button>
        <span>{t("ta.footer")}</span>
      </div>
    </section>
  );
}
