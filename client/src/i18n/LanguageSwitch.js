import Dropdown from "react-bootstrap/Dropdown";
import Flag from "./Flag";
import { LANGUAGES, setLanguage, useLanguage } from "./language";
import "./LanguageSwitch.css";

export default function LanguageSwitch() {
  const { lang, t } = useLanguage();
  return (
    <Dropdown className="lang-switch" align="end">
      <Dropdown.Toggle
        id="language-switch"
        bsPrefix="lang-switch-toggle"
        aria-label={`${t("lang.label")}: ${lang.toUpperCase()}`}
        title="Language / Ngôn ngữ"
      >
        <Flag code={lang} />
        <span>{lang.toUpperCase()}</span>
        <i className="fa-solid fa-chevron-down" aria-hidden="true" />
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {LANGUAGES.map(({ code, name }) => (
          <Dropdown.Item
            key={code}
            as="button"
            type="button"
            lang={code}
            active={code === lang}
            aria-current={code === lang ? "true" : undefined}
            onClick={() => setLanguage(code)}
            className="lang-switch-item"
          >
            <Flag code={code} />
            <span>{name}</span>
            {code === lang && <i className="fa-solid fa-check" aria-hidden="true" />}
          </Dropdown.Item>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  );
}
