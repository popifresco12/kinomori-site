import { Link, NavLink } from "react-router-dom";
import { useEffect, type ReactNode } from "react";
import { useI18n } from "../i18n/I18nContext";
import { LanguageSwitcher } from "../components/LanguageSwitcher";

/* ------------------------------------------------------------------ */
/*  Layout simple para páginas de contenido (productos / workshops)    */
/* ------------------------------------------------------------------ */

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
    <div className="page-shell">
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
