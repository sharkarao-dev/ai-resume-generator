import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Adds a Content Security Policy to the built page: scripts, styles, API calls and images may
 * come only from this site, and frames only from PDFs the page itself made, so injected
 * markup could not load or send anything elsewhere.
 * Build only, because the dev server's hot reload needs an inline script.
 */
function contentSecurityPolicy(): Plugin {
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self'",
    "font-src 'self'",
    // The PDF preview shows the downloaded file in a frame, from a blob: address.
    "frame-src blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  return {
    name: "content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: policy },
        injectTo: "head-prepend",
      },
    ],
  };
}

// The dev server forwards /api to the API, so the browser sees one address and the API's
// CORS setting (CLIENT_ORIGIN) stays the dev server's address.
export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://localhost:4000" },
  },
  preview: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://localhost:4000" },
  },
  build: { sourcemap: false },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/setup.ts"],
  },
});
