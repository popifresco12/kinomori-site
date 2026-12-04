import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/* ------------------------------------------------------------------ */
/*  Cabeceras de seguridad para GitHub Pages                           */
/*                                                                    */
/*  GitHub Pages no deja configurar cabeceras HTTP, así que la         */
/*  Content-Security-Policy y la Referrer-Policy van como <meta>.      */
/*  Solo se inyectan en el build: en `npm run dev` Vite usa scripts    */
/*  inline para el HMR y la CSP lo rompería.                           */
/*                                                                    */
/*  Si conectas el backend de reservas (Google Apps Script) ya está    */
/*  permitido en connect-src. Si añades otro servicio (Stripe,         */
/*  Plausible…), añade su dominio aquí.                               */
/* ------------------------------------------------------------------ */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' mailto:",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join('; ')

function securityHeaders(): Plugin {
  return {
    name: 'kinomori-security-headers',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend',
        },
        {
          tag: 'meta',
          attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

// https://vite.dev/config/
// base: ruta del repo en GitHub Pages (popifresco12.github.io/kinomori-site/)
export default defineConfig({
  plugins: [react(), securityHeaders()],
  base: '/kinomori-site/',
  build: {
    // No publicar los mapas de código fuente en producción
    sourcemap: false,
  },
})
