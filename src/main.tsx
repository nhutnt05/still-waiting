import "./sentry";
import React from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import { SessionProvider } from "convex-helpers/react/sessions";
import { useLocalStorage } from "@/lib/useLocalStorage";
import App from "./App.tsx";
import "./index.css";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ConvexProvider client={convex}>
      {/* Anonymous visitor id for reactions and rate limits (convex-helpers "Session tracking"). */}
      <SessionProvider useStorage={useLocalStorage}>
        <BrowserRouter>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </BrowserRouter>
      </SessionProvider>
    </ConvexProvider>
  </React.StrictMode>,
);
