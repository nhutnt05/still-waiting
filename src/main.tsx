import "./sentry";
import React from "react";
import * as Sentry from "@sentry/react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { SessionProvider } from "convex-helpers/react/sessions";
import { useLocalStorage } from "@/lib/useLocalStorage";
import App from "./App.tsx";
import "./index.css";

function CrashNote() {
  return (
    <main className="wrap py-24 text-center">
      <h1 className="font-display text-4xl">This page tripped over its leash.</h1>
      <p className="mt-3 text-ink-soft">The error was reported. Reload the page to try again.</p>
      <a href="/" className="mt-6 inline-block font-bold text-tag-deep underline">Back to the wall</a>
    </main>
  );
}

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ConvexProvider client={convex}>
      {/* Anonymous visitor id for reactions and rate limits (convex-helpers "Session tracking"). */}
      <SessionProvider useStorage={useLocalStorage}>
        <BrowserRouter>
          {/* Sentry React docs: "<Sentry.ErrorBoundary fallback={<p>An error has occurred</p>}>" */}
          <Sentry.ErrorBoundary fallback={<CrashNote />}>
            <App />
          </Sentry.ErrorBoundary>
        </BrowserRouter>
      </SessionProvider>
    </ConvexProvider>
  </React.StrictMode>,
);
