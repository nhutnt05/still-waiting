import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { looksLikeDsn } from "./convex/lib/scrub";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // VITE_* values are inlined into the public bundle, so a token pasted in place of the DSN would
  // ship to every visitor. Only a real DSN gets through; anything else becomes "" (Sentry off).
  const dsn = loadEnv(mode, process.cwd(), "VITE_").VITE_SENTRY_DSN ?? process.env.VITE_SENTRY_DSN ?? "";
  const safeDsn = dsn && looksLikeDsn(dsn) ? dsn.trim() : "";
  if (dsn && !safeDsn) console.warn("sentry off in the browser: VITE_SENTRY_DSN is not a DSN (value not printed)");
  return {
    plugins: [react()],
    define: { "import.meta.env.VITE_SENTRY_DSN": JSON.stringify(safeDsn) },
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  };
});
