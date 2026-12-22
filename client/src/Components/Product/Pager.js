import { useLanguage } from "../../i18n/language";
import "./Pager.css";

const pagesAround = (current, count) => {
  const pages = new Set([1, count, current - 1, current, current + 1]);
  const shown = [...pages]
    .filter((p) => p >= 1 && p <= count)
    .sort((a, b) => a - b);
  return shown.flatMap((p, i) =>
    i > 0 && p - shown[i - 1] > 1 ? [`gap-${p}`, p] : [p]
  );
};

const Pager = ({ current, count, onChange }) => {
  const { t } = useLanguage();
  if (!count || count <= 1) return null;
  return (
    <nav className="ts-pager" aria-label={t("list.pages")}>
      <button
        type="button"
        disabled={current <= 1}
        onClick={() => onChange(current - 1)}
        aria-label={t("list.prev")}
      >
        <i className="fa-solid fa-chevron-left" aria-hidden="true" />
      </button>
      {pagesAround(current, count).map((p) =>
        typeof p === "string" ? (
          <span key={p}>…</span>
        ) : (
          <button
            key={p}
            type="button"
            aria-label={t("list.page", { page: p })}
            aria-current={p === current ? "page" : undefined}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        )
      )}
      <button
        type="button"
        disabled={current >= count}
        onClick={() => onChange(current + 1)}
        aria-label={t("list.next")}
      >
        <i className="fa-solid fa-chevron-right" aria-hidden="true" />
      </button>
    </nav>
  );
};

export default Pager;
