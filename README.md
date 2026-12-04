# Kinomori · Tamraght

Web del restaurante Kinomori (cocina asiática, té y workshops en Tamraght, Marruecos).
React + Vite, desplegada en GitHub Pages: https://popifresco12.github.io/kinomori-site/

## Desarrollo

```bash
npm ci
npm run dev      # http://localhost:5173/kinomori-site/
npm run lint
npm run build    # genera dist/
```

Cada push a `main` despliega automáticamente (`.github/workflows/deploy.yml`).

## Dónde se cambia cada cosa

| Qué | Archivo |
| --- | --- |
| Email y WhatsApp de contacto | `src/contact.ts` |
| Reglas de reservas (turnos, aforo, días cerrados) | `src/reserve-config.ts` |
| URL del backend de reservas (Apps Script) | `src/reserve-config.ts` → `APPS_SCRIPT_URL` |
| Textos en 5 idiomas | `src/i18n/translations.ts` |
| Platos, productos y workshops | `src/data.ts` |
| Política de seguridad (CSP) | `vite.config.ts` |

## Seguridad

- **CSP y Referrer-Policy**: GitHub Pages no permite cabeceras HTTP, así que van como `<meta>` y
  se inyectan solo en el build (`vite.config.ts`). No hay scripts inline: si añades un servicio
  externo (Stripe, Plausible, Google Fonts…) añade su dominio a la CSP o el navegador lo bloqueará.
- **Reservas**: el formulario valida y limpia los datos, tiene un campo trampa (honeypot) contra
  bots y un tiempo mínimo entre envíos. Solo acepta como backend una URL
  `https://script.google.com/macros/s/…/exec`.
- **Sin backend conectado** la web ya no finge una reserva confirmada: prepara la solicitud para
  que el cliente la envíe por email (o WhatsApp si configuras `CONTACT_WHATSAPP`).
- **El Apps Script debe volver a validarlo todo.** Cualquiera puede llamar a la URL `/exec`
  directamente. Como mínimo, en `doPost`:
  - comprobar tipos y longitudes (nombre ≤ 80, teléfono ≤ 24, notas ≤ 500);
  - aceptar solo turnos de la lista y fechas dentro de la ventana de reserva;
  - recalcular el aforo en el servidor (no fiarse de lo que mande la web);
  - limitar envíos por teléfono/día (`CacheService`) para frenar el spam;
  - no insertar nunca el texto del cliente como HTML en emails.
- **Dependencias**: Dependabot (`.github/dependabot.yml`) abre PRs con parches de seguridad y el
  workflow ejecuta `npm audit` en cada despliegue.
- **Scripts de imágenes** (`scripts/`): leen rutas de variables de entorno
  (`HERMES_AGENT_DIR`, `KINOMORI_MEDIA_DIR`) y nunca imprimen la clave de la API.
  No subas claves al repositorio.
