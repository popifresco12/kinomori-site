import { useEffect, useMemo, useRef, useState } from "react";
import { SiteLayout } from "./SiteLayout";
import { useI18n } from "../i18n/I18nContext";
import {
  getAvailability,
  createBooking,
  isDateBookable,
  isDemoMode,
  isValidPhone,
  sanitizeBooking,
  LIMITS,
  type BookingPayload,
  type SlotAvailability,
} from "../reserve-api";
import { RESERVE_CONFIG, SLOT_LABELS } from "../reserve-config";
import { mailtoLink, whatsappLink } from "../contact";

// Tiempo mínimo entre envíos (anti doble clic / spam desde la misma pestaña)
const SUBMIT_COOLDOWN_MS = 8000;

/** Texto plano de la solicitud, para email o WhatsApp en modo demo. */
function bookingMessage(b: BookingPayload): string {
  return [
    "Kinomori — reservation request",
    `Date: ${b.date}`,
    `Sitting: ${SLOT_LABELS[b.slot] ?? b.slot}`,
    `People: ${b.people}`,
    `Name: ${b.name}`,
    `Phone: ${b.phone}`,
    b.email ? `Email: ${b.email}` : "",
    b.notes ? `Notes: ${b.notes}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

// Fecha de hoy en formato YYYY-MM-DD (zona local)
function todayISO(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}
function maxISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + RESERVE_CONFIG.bookingWindowDays);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

type State = "form" | "sending" | "done" | "handoff";

export function ReservePage() {
  const { t, lang } = useI18n();
  const tr = t as unknown as (k: string) => string; // t acepta claves punteadas
  const r = (k: string) => tr(`reserve.${k}`);

  const [date, setDate] = useState<string>(todayISO());
  const [slot, setSlot] = useState<string>("");
  const [people, setPeople] = useState<number>(2);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  const [slots, setSlots] = useState<SlotAvailability[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [state, setState] = useState<State>("form");
  const [error, setError] = useState<string>("");
  // Honeypot: campo invisible para personas; los bots suelen rellenarlo
  const [website, setWebsite] = useState("");
  const lastSubmit = useRef(0);
  const [handoff, setHandoff] = useState<BookingPayload | null>(null);

  const dateOk = useMemo(() => isDateBookable(date), [date]);

  // Consulta disponibilidad cada vez que cambia la fecha
  useEffect(() => {
    if (!dateOk) {
      setSlots(null);
      setSlot("");
      return;
    }
    let alive = true;
    setLoadingSlots(true);
    setSlot("");
    getAvailability(date)
      .then((s) => {
        if (alive) setSlots(s);
      })
      .catch(() => {
        if (alive) setSlots([]);
      })
      .finally(() => {
        if (alive) setLoadingSlots(false);
      });
    return () => {
      alive = false;
    };
  }, [date, dateOk]);

  const availableSlots = (slots ?? []).filter((s) => s.available);
  const anySlotLeft = availableSlots.length > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (website) return; // bot: ignorar en silencio
    const now = Date.now();
    if (now - lastSubmit.current < SUBMIT_COOLDOWN_MS) {
      setError(r("errorTooFast"));
      return;
    }
    if (!slot) {
      setError(r("errorSlot"));
      return;
    }
    if (name.trim().length < 2) {
      setError(r("errorName"));
      return;
    }
    if (!isValidPhone(phone.trim())) {
      setError(r("errorPhone"));
      return;
    }
    const payload = sanitizeBooking({
      name,
      email,
      phone,
      people,
      date,
      slot,
      notes: notes || undefined,
      lang,
    });
    if (!payload) {
      setError(r("errorGeneric"));
      return;
    }
    lastSubmit.current = now;

    // Sin backend: no fingimos una reserva. Preparamos el mensaje para que
    // el cliente lo envíe por email/WhatsApp y el restaurante lo confirme.
    if (isDemoMode()) {
      setHandoff(payload);
      setState("handoff");
      return;
    }

    setState("sending");
    try {
      const res = await createBooking(payload);
      if (res.ok) {
        setState("done");
      } else {
        setError(res.error === "slot-full" ? r("errorSlot") : r("errorGeneric"));
        setState("form");
      }
    } catch {
      setError(r("errorGeneric"));
      setState("form");
    }
  }

  function reset() {
    setState("form");
    setHandoff(null);
    setSlot("");
    setNotes("");
    setName("");
    setEmail("");
    setPhone("");
    setPeople(2);
  }

  // ── Modo demo: enviar la solicitud por email / WhatsApp ──
  if (state === "handoff" && handoff) {
    const msg = bookingMessage(handoff);
    const wa = whatsappLink(msg);
    return (
      <SiteLayout title={r("demoTitle")} kicker={r("kicker")}>
        <div className="reserve reserve--done">
          <p className="reserve-done-note">{r("demoNotice")}</p>
          <div className="reserve-recap">
            <div>
              <span>{r("date")}</span>
              <strong>{handoff.date}</strong>
            </div>
            <div>
              <span>{r("slot")}</span>
              <strong>{SLOT_LABELS[handoff.slot] ?? handoff.slot}</strong>
            </div>
            <div>
              <span>{r("people")}</span>
              <strong>{handoff.people}</strong>
            </div>
            <div>
              <span>{r("name")}</span>
              <strong>{handoff.name}</strong>
            </div>
          </div>
          <div className="reserve-actions">
            {wa && (
              <a className="reserve-submit" href={wa} target="_blank" rel="noopener noreferrer">
                {r("demoWhatsapp")}
              </a>
            )}
            <a
              className={wa ? "reserve-secondary" : "reserve-submit"}
              href={mailtoLink(`Reservation · ${handoff.date} ${handoff.slot}`, msg)}
            >
              {r("demoCta")}
            </a>
            <button type="button" className="reserve-secondary" onClick={() => setState("form")}>
              ← {r("title")}
            </button>
          </div>
        </div>
      </SiteLayout>
    );
  }

  // ── Pantalla de confirmación ──
  if (state === "done") {
    return (
      <SiteLayout title={r("confirmTitle")} kicker={r("kicker")}>
        <div className="reserve reserve--done">
          <div className="reserve-success">✓</div>
          <h2>{r("success")}</h2>
          <p className="reserve-done-note">{r("successNote")}</p>
          <div className="reserve-recap">
            <div>
              <span>{r("date")}</span>
              <strong>{date}</strong>
            </div>
            <div>
              <span>{r("slot")}</span>
              <strong>{slot}</strong>
            </div>
            <div>
              <span>{r("people")}</span>
              <strong aria-live="polite">{people}</strong>
            </div>
            <div>
              <span>{r("name")}</span>
              <strong>{name}</strong>
            </div>
          </div>
          <button type="button" className="reserve-submit" onClick={reset}>
            {r("another")}
          </button>
        </div>
      </SiteLayout>
    );
  }

  return (
    <SiteLayout title={r("title")} kicker={r("kicker")}>
      <div className="reserve">
        <p className="reserve-intro">{r("intro")}</p>

        {isDemoMode() && (
          <div className="reserve-demo-note" role="note">
            {r("demoNotice")}
          </div>
        )}

        <form className="reserve-form" onSubmit={onSubmit}>
          {/* Honeypot anti-bots: oculto para personas y lectores de pantalla */}
          <div className="reserve-hp" aria-hidden="true">
            <label>
              Website
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </label>
          </div>
          {/* Día */}
          <label className="reserve-field">
            <span>{r("date")}</span>
            <input
              type="date"
              value={date}
              min={todayISO()}
              max={maxISO()}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>

          {/* Personas */}
          <label className="reserve-field">
            <span>{r("people")}</span>
            <div className="reserve-people">
              <button
                type="button"
                onClick={() => setPeople((p) => Math.max(1, p - 1))}
                aria-label={`${r("people")} −`}
              >
                −
              </button>
              <strong>{people}</strong>
              <button
                type="button"
                onClick={() =>
                  setPeople((p) => Math.min(RESERVE_CONFIG.maxPeoplePerSlot, p + 1))
                }
                aria-label={`${r("people")} +`}
              >
                +
              </button>
            </div>
            <em className="reserve-hint">{r("maxPeople")}</em>
          </label>

          {/* Turnos */}
          <fieldset className="reserve-field reserve-slots">
            <legend>
              {r("slot")} <em>({r("duration")})</em>
            </legend>
            {loadingSlots && <p className="reserve-hint">{r("loadingSlots")}</p>}
            {!loadingSlots && dateOk && !anySlotLeft && (
              <p className="reserve-noslots">🚫 {r("noSlots")}</p>
            )}
            {!loadingSlots &&
              availableSlots.map((s) => (
                <label key={s.slot} className={`reserve-slot${slot === s.slot ? " is-active" : ""}`}>
                  <input
                    type="radio"
                    name="slot"
                    value={s.slot}
                    checked={slot === s.slot}
                    onChange={() => setSlot(s.slot)}
                  />
                  <span className="reserve-slot-time">{s.label}</span>
                  <span className="reserve-slot-left">
                    {s.peopleLeft > 0 ? `${s.peopleLeft} ${r("peopleLeft")}` : r("slotFull")}
                  </span>
                </label>
              ))}
          </fieldset>

          {/* Datos de contacto */}
          <label className="reserve-field">
            <span>{r("name")}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={LIMITS.name}
              autoComplete="name"
            />
          </label>

          <label className="reserve-field">
            <span>{r("phone")}</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              maxLength={LIMITS.phone}
              inputMode="tel"
              pattern="\+?[0-9\s\-\(\)]{7,24}"
              autoComplete="tel"
              placeholder="+212 …"
            />
          </label>

          <label className="reserve-field">
            <span>
              {r("email")} <em>({r("optional")})</em>
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={LIMITS.email}
              autoComplete="email"
            />
          </label>

          <label className="reserve-field reserve-field--full">
            <span>
              {r("notes")} <em>({r("optional")})</em>
            </span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              maxLength={LIMITS.notes}
            />
          </label>

          <p className="reserve-table-notice">{r("tableNotice")}</p>

          {error && (
            <p className="reserve-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="reserve-submit"
            disabled={state === "sending" || !slot || !dateOk}
          >
            {state === "sending" ? r("submitting") : r("submit")}
          </button>
        </form>
      </div>
    </SiteLayout>
  );
}
