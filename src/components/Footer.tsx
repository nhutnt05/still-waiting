// Honesty note + the partners that really run in this app (docs/04 §2.1 Footer).
export function Footer() {
  return (
    <footer className="wrap mt-24 border-t border-edge py-10 text-xs text-ink-soft">
      <p className="max-w-[62ch]">
        Intros are written by AI from each shelter's own notes, and every sentence is checked against those notes
        before it is shown. We link to the shelter; adoptions happen there.
      </p>
      <p className="mt-4">Built with Convex, Firecrawl, Anchor Browser, Photon and Sentry.</p>
    </footer>
  );
}
