// Honesty note + the partners that really run in this app, each with the job it does (docs/04 §2.1 Footer).
import { Link } from "react-router-dom";
import { PawMark } from "./PawMark";

const PARTNERS = [
  { name: "Convex", href: "https://convex.dev", job: "database, ingest workflow and live counts" },
  { name: "Firecrawl", href: "https://firecrawl.dev", job: "reads each shelter's adoption page" },
  { name: "Anchor Browser", href: "https://anchorbrowser.io", job: "a real browser for pages that block bots" },
  { name: "Photon", href: "https://photon.codes", job: "the iMessage bot for group chats" },
  { name: "Sentry", href: "https://sentry.io", job: "error tracking, personal data scrubbed" },
];

export function Footer() {
  return (
    <footer className="mt-24 border-t border-edge">
      <div className="wrap grid gap-10 py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-16">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 font-display text-lg text-ink">
            <PawMark className="h-5 w-5 text-tag" /> Still Waiting
          </Link>
          <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-ink">
            Intros are written by AI from each shelter's own notes, and every sentence is checked against those
            notes before it is shown.
          </p>
          <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-ink-soft">
            We link to the shelter; adoptions happen there.
          </p>
        </div>

        <div>
          <h2 className="font-display text-base text-ink">Built with</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {PARTNERS.map((p) => (
              <li key={p.name} className="text-xs leading-snug">
                <a className="link font-bold" href={p.href} target="_blank" rel="noreferrer">
                  {p.name}
                </a>
                <span className="block text-ink-soft">{p.job}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-edge/70">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-5 text-xs text-ink-soft">
          <span>Made for Build Break, week 2.</span>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-1">
            <a className="link" href="/#how">
              How it works
            </a>
            <Link className="link" to="/proof">
              Proof
            </Link>
            <a className="link" href="https://github.com/nhutnt05/still-waiting" target="_blank" rel="noreferrer">
              Source on GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
