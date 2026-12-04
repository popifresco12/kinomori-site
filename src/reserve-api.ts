/* ------------------------------------------------------------------ */
/*  Cliente del backend de reservas (Google Apps Script)               */
/*                                                                    */
/*  - getAvailability(date) → cuántas plazas quedan en cada turno      */
/*  - createBooking(payload) → envía la reserva                         */
/*                                                                    */
/*  Si APPS_SCRIPT_URL está vacío, trabaja en "modo demo": calcula     */
/*  las franjas en local (para poder diseñar y probar) pero marca      */
/*  demo=true y no envía nada. Cuando pegues la URL real, todo         */
/*  empieza a funcionar sin tocar el resto del código.                 */
/* ------------------------------------------------------------------ */

import { APPS_SCRIPT_URL, RESERVE_CONFIG, SLOT_LABELS } from "./reserve-config";

export type SlotAvailability = {
  slot: string; // "18:00"
  label: string; // "18:00 – 19:30"
  available: boolean; // ¿queda sitio?
  peopleLeft: number; // plazas libres (0 si está lleno)
};

export type BookingPayload = {
  name: string;
  email: string;
  phone: string;
  people: number;
  date: string; // YYYY-MM-DD
  slot: string; // "18:00"
  notes?: string;
  lang: string;
};

// Solo se acepta una URL https de Google Apps Script como backend.
const BACKEND_OK = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(APPS_SCRIPT_URL);
if (APPS_SCRIPT_URL && !BACKEND_OK) {
  console.warn("[reservas] APPS_SCRIPT_URL no parece una URL /exec de Apps Script: modo demo.");
}

export const isDemoMode = () => !BACKEND_OK;

// ── Límites de los campos (los mismos que usa el formulario) ──
export const LIMITS = {
  name: 80,
  email: 120,
  phone: 24,
  notes: 500,
} as const;

const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
// Teléfono internacional: +, dígitos, espacios, guiones, paréntesis. 7–15 dígitos.
const PHONE_RE = /^\+?[0-9\s\-()]{7,24}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Quita caracteres de control y recorta. Evita meter basura en el calendario/email. */
export function cleanText(v: string, max: number): string {
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, max);
}

export function isValidPhone(v: string): boolean {
  const digits = v.replace(/\D/g, "").length;
  return PHONE_RE.test(v) && digits >= 7 && digits <= 15;
}

export function isValidEmail(v: string): boolean {
  return v === "" || (v.length <= LIMITS.email && EMAIL_RE.test(v));
}

/**
 * Valida y normaliza la reserva antes de enviarla.
 * OJO: esto es solo la primera barrera (UX). El Apps Script TIENE que
 * volver a validar todo, porque cualquiera puede llamar a la URL /exec
 * directamente sin pasar por la web.
 */
export function sanitizeBooking(p: BookingPayload): BookingPayload | null {
  const name = cleanText(p.name, LIMITS.name);
  const email = cleanText(p.email, LIMITS.email);
  const phone = cleanText(p.phone, LIMITS.phone);
  const notes = p.notes ? cleanText(p.notes, LIMITS.notes) : undefined;
  const people = Math.trunc(Number(p.people));
  if (name.length < 2) return null;
  if (!isValidPhone(phone)) return null;
  if (!isValidEmail(email)) return null;
  if (!Number.isFinite(people) || people < 1 || people > RESERVE_CONFIG.maxPeoplePerSlot) return null;
  if (!DATE_RE.test(p.date) || !isDateBookable(p.date)) return null;
  if (!(RESERVE_CONFIG.slots as readonly string[]).includes(p.slot)) return null;
  const lang = /^[a-z]{2}$/.test(p.lang) ? p.lang : "en";
  return { name, email, phone, people, date: p.date, slot: p.slot, notes, lang };
}

const TIMEOUT_MS = 12000;

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: ctrl.signal,
      redirect: "follow",
      credentials: "omit", // nunca mandar cookies de Google al backend
      referrerPolicy: "strict-origin-when-cross-origin",
    });
  } finally {
    window.clearTimeout(timer);
  }
}

// GET al Apps Script. JSONP-less: el script responde con CORS abierto
// (se configura con doGet y ContentService MIME_JSON).
async function callBackend<T>(params: Record<string, string>): Promise<T> {
  const url = new URL(APPS_SCRIPT_URL);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetchWithTimeout(url.toString(), { method: "GET" });
  if (!res.ok) throw new Error(`backend ${res.status}`);
  return (await res.json()) as T;
}

export async function getAvailability(date: string): Promise<SlotAvailability[]> {
  // Modo demo: sin backend, todas las franjas "disponibles" y aforo completo.
  // Sirve para maquetar y probar la UI antes de conectar.
  if (isDemoMode()) {
    return RESERVE_CONFIG.slots.map((slot) => ({
      slot,
      label: SLOT_LABELS[slot] ?? slot,
      available: true,
      peopleLeft: RESERVE_CONFIG.maxPeoplePerSlot,
    }));
  }
  const data = await callBackend<{ ok: boolean; slots: SlotAvailability[] }>({
    action: "availability",
    date,
  });
  if (!data || data.ok !== true || !Array.isArray(data.slots)) throw new Error("availability failed");
  // No confiamos ciegamente en la respuesta: solo turnos conocidos y números sanos
  return data.slots
    .filter((s) => (RESERVE_CONFIG.slots as readonly string[]).includes(String(s.slot)))
    .map((s) => {
      const left = Math.max(0, Math.trunc(Number(s.peopleLeft) || 0));
      return {
        slot: String(s.slot),
        label: SLOT_LABELS[String(s.slot)] ?? String(s.slot),
        available: Boolean(s.available) && left > 0,
        peopleLeft: left,
      };
    });
}

export async function createBooking(payload: BookingPayload): Promise<{ ok: boolean; id?: string; error?: string }> {
  // En modo demo no hay backend: la página ofrece enviar la solicitud por
  // email/WhatsApp en vez de fingir una reserva confirmada.
  if (isDemoMode()) {
    return { ok: false, error: "demo" };
  }
  const clean = sanitizeBooking(payload);
  if (!clean) return { ok: false, error: "invalid" };
  // Apps Script doPost lee el cuerpo JSON.
  const res = await fetchWithTimeout(APPS_SCRIPT_URL, {
    method: "POST",
    // text/plain evita el preflight CORS: Apps Script no lo exige y así
    // el navegador manda la petición directa.
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(clean),
  });
  if (!res.ok) throw new Error(`backend ${res.status}`);
  const data = (await res.json()) as { ok?: unknown; id?: unknown; error?: unknown };
  return {
    ok: data?.ok === true,
    id: typeof data?.id === "string" ? data.id.slice(0, 64) : undefined,
    error: typeof data?.error === "string" ? data.error.slice(0, 64) : undefined,
  };
}

// ── Validación de la fecha (días cerrados, ventana de reserva) ──
export function isDateBookable(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr + "T12:00:00");
  if (Number.isNaN(d.getTime())) return false; // mediodía: evita el lío de zonas horarias
  const day = d.getDay();
  if (RESERVE_CONFIG.closedDays.includes(day)) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const max = new Date(today);
  max.setDate(max.getDate() + RESERVE_CONFIG.bookingWindowDays);
  return d >= today && d <= max;
}
