import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "./i18n/I18nContext";
import { LanguageSwitcher } from "./components/LanguageSwitcher";

/* ------------------------------------------------------------------ */
/*  Kinomori — el viaje: de un mercado nocturno en Asia a la mesa en   */
/*  Tamraght. Cada escena hace zoom hacia un punto y se funde en la    */
/*  siguiente, como si la cámara avanzara a través de la historia.     */
/*  Los textos se resuelven desde el diccionario i18n (scenes.N.*).    */
/* ------------------------------------------------------------------ */

/** Capítulos del viaje. `focus` es el punto hacia el que hace zoom la
 *  cámara al pasar al capítulo siguiente (x% y% de la imagen). */
const SCENES: { img: string; focus: string; cta?: { to: string } }[] = [
  { img: "scenes/story-market.webp", focus: "58% 70%" },          // el wok del mercado
  { img: "scenes/story-ship.webp", focus: "42% 52%" },            // la cabina con faroles
  { img: "scenes/story-tamraght.webp", focus: "52% 50%" },        // la casa junto a la playa
  { img: "scenes/scene01-cocina.webp", focus: "50% 72%" },        // la sartén
  { img: "scenes/story-wok.webp", focus: "48% 40%", cta: { to: "/menu" } }, // la llama
  { img: "scenes/story-fusion.webp", focus: "68% 58%" },          // el cuenco
  { img: "scenes/scene03-tea-room.webp", focus: "72% 38%", cta: { to: "/te" } }, // la tetera
  { img: "scenes/scene05-productos.webp", focus: "58% 48%", cta: { to: "/productos" } },
  { img: "scenes/scene08-workshops.webp", focus: "50% 62%", cta: { to: "/workshops" } },
  { img: "scenes/story-table.webp", focus: "50% 50%", cta: { to: "/reservas" } },
];

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function KinomoriWorld() {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const bar = useRef<HTMLDivElement | null>(null);

  /* Motor del viaje: el scroll marca una posición continua (0 … N-1).
   * Cada escena hace zoom hacia su punto focal y se disuelve en la
   * siguiente, que ya viene avanzando. Todo con transform/opacity en
   * requestAnimationFrame, interpolado para que se sienta suave. */
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const last = SCENES.length - 1;
    let target = 0;
    let pos = 0;
    let raf = 0;
    let shown = -1;

    const readTarget = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      target = max > 0 ? clamp(window.scrollY / max) * last : 0;
    };

    const paint = () => {
      layers.current.forEach((el, i) => {
        if (!el) return;
        const d = pos - i; // <0: aún por llegar · 0..1: saliendo
        let opacity = 0;
        let scale = 1;
        if (d <= -1 || d >= 1) {
          opacity = 0;
        } else if (d < 0) {
          // la siguiente aparece debajo del zoom de la actual
          opacity = smooth(-0.45, -0.05, d);
          scale = 1.04 + 0.04 * (d + 1);
        } else {
          // la actual avanza despacio y al final acelera hacia su foco
          const out = smooth(0.5, 1, d);
          opacity = i === last ? 1 : 1 - smooth(0.62, 0.96, d);
          scale = reduce ? 1 : 1.08 + 0.06 * d + 0.55 * out * out;
        }
        if (i === 0 && d <= 0) opacity = 1;
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = reduce ? "none" : `scale(${scale.toFixed(4)})`;
        el.style.visibility = opacity > 0.001 ? "visible" : "hidden";
      });
      if (bar.current) bar.current.style.transform = `scaleX(${(pos / last).toFixed(4)})`;
      const now = Math.min(last, Math.round(pos));
      if (now !== shown) {
        shown = now;
        setActive(now);
      }
    };

    const tick = () => {
      const delta = target - pos;
      pos += Math.abs(delta) < 0.0005 ? delta : delta * (reduce ? 1 : 0.12);
      paint();
      raf = Math.abs(target - pos) > 0.0001 ? requestAnimationFrame(tick) : 0;
    };

    const onScroll = () => {
      readTarget();
      if (!raf) raf = requestAnimationFrame(tick);
    };

    readTarget();
    pos = target;
    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const jumpTo = (index: number) => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({
      top: (index / (SCENES.length - 1)) * maxScroll,
      behavior: "smooth",
    });
  };

  return (
    <main className="journey-track" aria-label={t("ui.journeyAria")}>
      <section className="journey-shell">
        {/* Fondo: video por capítulo si existe; si no, imagen estática */}
        <div className="kage-stage" aria-hidden="true">
          {SCENES.map((scene, index) => (
            <div
              key={scene.img}
              ref={(el) => {
                layers.current[index] = el;
              }}
              className="kage-film-wrap"
              style={{ transformOrigin: scene.focus, zIndex: index }}
            >
              <img
                className="kage-film kage-film-img"
                src={scene.img}
                alt=""
                draggable={false}
                decoding="async"
                fetchPriority={index < 2 ? "high" : "low"}
              />
            </div>
          ))}
        </div>

        <div className="journey-shade" aria-hidden="true" />

        <header className="journey-topbar">
          <div className="journey-brand">
            <span className="journey-brand-kinomori">Kinomori</span>
            <span className="journey-brand-kanji" aria-hidden="true">
              木の森
            </span>
          </div>
          {/* Antes era texto plano: ahora son enlaces reales */}
          <nav className="journey-meta" aria-label="Kinomori">
            <Link to="/reservas" className="journey-book journey-book--inline">
              {t("nav.reservations")}
            </Link>
            <Link to="/menu">{t("nav.menu")}</Link>
            <Link to="/te">{t("nav.tea")}</Link>
            <Link to="/productos">{t("nav.shop")}</Link>
            <Link to="/workshops">{t("nav.workshops")}</Link>
          </nav>
          <div className="journey-actions">
            <Link to="/reservas" className="journey-book">
              {t("nav.reservations")}
            </Link>
            <LanguageSwitcher compact />
          </div>
        </header>

        <div className="journey-copy-layer">
          {SCENES.map((scene, index) => (
            <article
              className={`journey-copy ${active === index ? "is-active" : ""}`}
              key={index}
              aria-hidden={active !== index}
            >
              <div className="journey-kicker">{t(`scenes.${index}.kicker`)}</div>
              <h1 className="journey-title">{t(`scenes.${index}.title`)}</h1>
              <p className="journey-body">{t(`scenes.${index}.body`)}</p>
              <span className="journey-note">{t(`scenes.${index}.note`)}</span>
              {scene.cta && (
                <Link
                  to={scene.cta.to}
                  className="journey-restart journey-cta"
                  onClick={(e) => e.stopPropagation()}
                >
                  {t(`scenes.${index}.ctaLabel`)} →
                </Link>
              )}
              {index === SCENES.length - 1 && (
                <button
                  className="journey-restart"
                  type="button"
                  onClick={() => jumpTo(0)}
                >
                  {t("ui.restart")}
                </button>
              )}
            </article>
          ))}
        </div>

        <nav className="journey-rail" aria-label={t("ui.chapters")}>
          {SCENES.map((_scene, index) => (
            <button
              className={`journey-dot ${active === index ? "is-active" : ""}`}
              type="button"
              key={index}
              onClick={() => jumpTo(index)}
              aria-label={`${t("ui.gotoChapter")}: ${t(`scenes.${index}.label`)}`}
              aria-current={active === index ? "step" : undefined}
            >
              <span className="journey-dot-label">{t(`scenes.${index}.label`)}</span>
            </button>
          ))}
        </nav>

        <footer className="journey-footer">
          <div className="journey-scroll">
            <i aria-hidden="true" />
            <span>{t("ui.scrollCamera")}</span>
          </div>
          <div className="journey-progress" aria-hidden="true">
            <div className="journey-progress-fill" ref={bar} />
          </div>
          <span>
            {String(active + 1).padStart(2, "0")} /{" "}
            {String(SCENES.length).padStart(2, "0")}
          </span>
        </footer>
      </section>
    </main>
  );
}
