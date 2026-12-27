// Routes (docs/04 §2). Route containers own the data; components stay presentational.
import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Dog } from "@/routes/Dog";
import { Home } from "@/routes/Home";

// Route-level code splitting (docs/04 §3 Lighthouse). Home and the dog card (where shared links
// land) ship in the first bundle; the rest load on demand.
const NewJob = lazy(() => import("@/routes/NewJob").then((m) => ({ default: m.NewJob })));
const NotFound = lazy(() => import("@/routes/NotFound").then((m) => ({ default: m.NotFound })));
const Proof = lazy(() => import("@/routes/Proof").then((m) => ({ default: m.Proof })));
const Shelter = lazy(() => import("@/routes/Shelter").then((m) => ({ default: m.Shelter })));

export default function App() {
  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Header />
      <div id="content">
        <Suspense fallback={<main className="wrap min-h-[60vh]" aria-busy />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/new/:jobId" element={<NewJob />} />
            <Route path="/d/:slug" element={<Dog />} />
            <Route path="/proof" element={<Proof />} />
            <Route path="/shelter/:scanId" element={<Shelter />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>
      <Footer />
    </>
  );
}
