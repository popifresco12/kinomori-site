import { useI18n } from "../i18n/I18nContext";
import { LANGS, type Lang } from "../i18n/translations";

/* ------------------------------------------------------------------ */
/*  Selector de idioma: EN · FR · ES · 中 · 日                          */
/*  Sin banderas: en Windows los emojis de bandera salen como "GB",    */
/*  "FR"… y duplicaban el texto. Un idioma tampoco es un país.         */
/* ------------------------------------------------------------------ */

const NAMES: Record<Lang, string> = {
  en: "English",
  fr: "Français",
  es: "Español",
  zh: "中文",
  ja: "日本語",
};

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useI18n();

  return (
    <div
      className={`lang-switcher${compact ? " lang-switcher--compact" : ""}`}
      role="group"
      aria-label="Language / Idioma / Langue"
    >
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          className={`lang-btn${lang === l.code ? " is-active" : ""}`}
          onClick={() => setLang(l.code as Lang)}
          aria-pressed={lang === l.code}
          aria-label={NAMES[l.code]}
          title={NAMES[l.code]}
          lang={l.code}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
