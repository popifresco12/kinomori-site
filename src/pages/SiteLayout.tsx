import { Link, NavLink } from "react-router-dom";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

/* ------------------------------------------------------------------ */
/*  Layout simple para páginas de contenido (productos / workshops)    */
/* ------------------------------------------------------------------ */

type Theme = "light" | "dark";
const THEME_KEY = "kinomori-theme";

/** Tema inicial: el que eligió la persona o, si no, el de su sistema. */
function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* sin almacenamiento */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const NAV = [
  { to: "/menu", key: "nav.menu" },
  { to: "/te", key: "nav.tea" },
  { to: "/productos", key: "nav.shop" },
  { to: "/workshops", key: "nav.workshops" },
] as const;

export function SiteLayout({
  children,
  title,
  kicker,
}: {
  children: ReactNode;
  title: string;
  kicker?: string;
}) {
  const { t } = useI18n();
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggleTheme = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignorar */
    }
  };

  // Título de pestaña por página e idioma (SEO + historial legible)
  useEffect(() => {
    const previous = document.title;
    document.title = title ? `${title} · Kinomori Tamraght` : "Kinomori · Tamraght";
    return () => {
      document.title = previous;
    };
  }, [title]);

  const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? "is-active" : undefined);

  return (
    <div className="page-shell" data-theme={theme}>
      {/* Con HashRouter un href="#id" cambiaría de ruta: movemos el foco a mano */}
      <a
        className="skip-link"
        href="#contenido"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("contenido")?.focus();
        }}
      >
        {t("ui.skipToContent")}
      </a>

      <header className="page-topbar">
        <Link to="/" className="page-brand" aria-label="Kinomori — home">
          <span className="page-brand-kinomori">Kinomori</span>
          <span className="page-brand-kanji" aria-hidden="true">
            木の森
          </span>
        </Link>
        <nav className="page-nav" aria-label="Kinomori">
          <NavLink to="/" end className={navClass}>
            {t("nav.journey")}
          </NavLink>
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className={navClass}>
              {t(item.key)}
            </NavLink>
          ))}
          <NavLink
            to="/reservas"
            className={({ isActive }) => `page-nav-cta${isActive ? " is-active" : ""}`}
          >
            {t("nav.reservations")}
          </NavLink>
        </nav>
        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Light mode" : "Dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
        >
          {theme === "dark" ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
            </svg>
          )}
        </button>
        <LanguageSwitcher compact />
      </header>

      <main className="page-main" id="contenido" tabIndex={-1}>
        <div className="page-heading">
          <span className="page-heading-kanji" aria-hidden="true">
            木の森
          </span>
          <div>
            {kicker && <div className="page-kicker">{kicker}</div>}
            <h1 className="page-title">{title}</h1>
          </div>
        </div>
        {children}
      </main>

      <footer className="page-footer">
        <span className="page-footer-brand">
          Kinomori <span aria-hidden="true">木の森</span> · Tamraght, Marruecos
        </span>
        <span>{t("footer.tagline")}</span>
        <Link to="/">← {t("back")}</Link>
      </footer>
    </div>
  );
}
