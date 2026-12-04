/* ------------------------------------------------------------------ */
/*  Contacto de Kinomori — CAMBIA AQUÍ cuando tengas el contacto real  */
/* ------------------------------------------------------------------ */

export const CONTACT_EMAIL = "hola@kinomori.example";

// WhatsApp en formato internacional SOLO con dígitos (sin +, espacios ni guiones).
// Ejemplo: "212600000000". Vacío = no se muestra el botón de WhatsApp.
export const CONTACT_WHATSAPP = "";

/** Enlace mailto seguro: asunto y cuerpo siempre codificados. */
export function mailtoLink(subject: string, body = ""): string {
  const params = [`subject=${encodeURIComponent(subject)}`];
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}?${params.join("&")}`;
}

/** Enlace de WhatsApp (wa.me) o null si no hay número configurado. */
export function whatsappLink(text: string): string | null {
  const digits = CONTACT_WHATSAPP.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
