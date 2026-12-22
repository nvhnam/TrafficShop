// The language switch of the top bar (Header.js): the flag and code of the
// shop's language, and a menu with both languages, each named in its own
// language. The shop assistant follows it (AssistantPanel.js).
import NavDropdown from "react-bootstrap/NavDropdown";
import Flag from "./Flag";
import { LANGUAGES, setLanguage, useLanguage } from "./language";
import "./LanguageSwitch.css";

export default function LanguageSwitch() {
  const { lang, t } = useLanguage();
  return (
    <NavDropdown
      className="lang-switch"
      align="end"
      id="language-switch"
      aria-label={t("lang.label")}
      title={
        <span className="lang-switch-current" title="Language / Ngôn ngữ">
          <Flag code={lang} />
          <span>{lang.toUpperCase()}</span>
        </span>
      }
    >
      {LANGUAGES.map(({ code, name }) => (
        <NavDropdown.Item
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
        </NavDropdown.Item>
      ))}
    </NavDropdown>
  );
}
