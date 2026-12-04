import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./index.css";
import App from "./App";
import { I18nProvider } from "./i18n/I18nContext";

/* ------------------------------------------------------------------ */
/*  SPA fallback de GitHub Pages                                       */
/*  404.html guarda la ruta pedida (p. ej. /kinomori-site/menu) y      */
/*  vuelve al home. Aquí la convertimos a la ruta hash (#/menu).       */
/*  Antes era un <script> inline en index.html: moverlo aquí permite   */
/*  una CSP estricta (script-src 'self') y validamos el valor para     */
/*  que nadie pueda colar una ruta rara a través de sessionStorage.    */
/* ------------------------------------------------------------------ */
(function restoreRedirect() {
  const KEY = ":kinomori-redirect";
  let saved: string | null = null;
  try {
    saved = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
  if (!saved) return;
  const base = import.meta.env.BASE_URL; // "/kinomori-site/"
  if (!saved.startsWith(base)) return;
  const rest = saved.slice(base.length).split(/[?#]/)[0];
  // Solo letras, números, guiones y barras: /productos/te-oolong, /menu…
  if (!/^[a-z0-9\-/]{1,80}$/i.test(rest)) return;
  window.history.replaceState(null, "", `${base}#/${rest.replace(/^\/+/, "")}`);
})();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <I18nProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </I18nProvider>
  </StrictMode>,
);
