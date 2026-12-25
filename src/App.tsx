// Routes (docs/04 §2). Route containers own the data; components stay presentational.
import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Dog } from "@/routes/Dog";
import { Home } from "@/routes/Home";
import { NewJob } from "@/routes/NewJob";
import { NotFound } from "@/routes/NotFound";

// The eval table is only needed on /proof, so it loads on its own.
const Proof = lazy(() => import("@/routes/Proof").then((m) => ({ default: m.Proof })));

export default function App() {
  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Header />
      <div id="content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new/:jobId" element={<NewJob />} />
          <Route path="/d/:slug" element={<Dog />} />
          <Route
            path="/proof"
            element={
              <Suspense fallback={<main className="wrap min-h-[60vh]" aria-busy />}>
                <Proof />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <Footer />
    </>
  );
}
