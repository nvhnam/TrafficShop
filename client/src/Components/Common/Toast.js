import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../i18n/language";
import "./Toast.css";

const TOAST_EVENT = "ts-toast";
const SHOWN_MS = 5000;

export const showToast = ({ text, type = "success", link = null }) =>
  window.dispatchEvent(
    new CustomEvent(TOAST_EVENT, { detail: { text, type, link } })
  );

const ToastHost = () => {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const { t } = useLanguage();

  const close = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  const wait = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), SHOWN_MS);
  }, []);

  useEffect(() => {
    const onToast = (event) => {
      setToast({ ...event.detail, id: Date.now() });
      wait();
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      clearTimeout(timer.current);
    };
  }, [wait]);

  return (
    <div className="ts-toast-host" role="status" aria-live="polite">
      {toast && (
        <div
          key={toast.id}
          className={`ts-toast ts-toast--${toast.type}`}
          onMouseEnter={() => clearTimeout(timer.current)}
          onMouseLeave={wait}
          onFocus={() => clearTimeout(timer.current)}
          onBlur={wait}
        >
          <i
            className={`fa-solid ${
              toast.type === "error" ? "fa-circle-exclamation" : "fa-circle-check"
            }`}
            aria-hidden="true"
          />
          <span>{toast.text}</span>
          {toast.link && (
            <Link to={toast.link.to} onClick={close}>
              {toast.link.label}
            </Link>
          )}
          <button type="button" onClick={close} aria-label={t("ta.close")}>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
};

export default ToastHost;
