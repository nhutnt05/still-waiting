// 404 (docs/04 §2.5): a sleepy dog, "This page went for a walk." and a way home.
import { Link } from "react-router-dom";

function SleepyDog() {
  return (
    <svg viewBox="0 0 220 120" width="220" height="120" aria-hidden className="text-ink">
      <ellipse cx="110" cy="104" rx="92" ry="9" fill="var(--card-edge)" />
      {/* body curled up */}
      <path d="M40 98c0-30 26-50 66-50s70 16 70 44c0 4-2 6-6 6H46c-4 0-6-0-6 0z" fill="var(--cork)" />
      {/* tail wrapped round */}
      <path d="M170 92c10-2 18-10 16-20" fill="none" stroke="var(--cork)" strokeWidth="9" strokeLinecap="round" />
      {/* head resting on paws */}
      <ellipse cx="62" cy="84" rx="26" ry="18" fill="var(--cork)" />
      <path d="M44 72c-6-10-4-22 4-26 4 8 6 16 4 24z" fill="var(--tag-deep)" opacity=".8" />
      <ellipse cx="40" cy="90" rx="6" ry="4.5" fill="currentColor" />
      {/* closed eye */}
      <path d="M56 80q5 4 10 0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      {/* paws */}
      <ellipse cx="70" cy="99" rx="11" ry="5" fill="var(--card)" stroke="var(--card-edge)" />
      <ellipse cx="92" cy="99" rx="11" ry="5" fill="var(--card)" stroke="var(--card-edge)" />
      {/* collar */}
      <path d="M80 70q6 16 2 30" fill="none" stroke="var(--collar)" strokeWidth="5" strokeLinecap="round" />
      <circle cx="84" cy="96" r="4" fill="var(--tag)" />
      {/* z z z */}
      <g fill="var(--ink-soft)" fontFamily="Fraunces, serif">
        <text x="98" y="40" fontSize="14">z</text>
        <text x="112" y="26" fontSize="18">z</text>
        <text x="130" y="12" fontSize="22">z</text>
      </g>
    </svg>
  );
}

export function NotFound() {
  return (
    <main className="wrap flex flex-col items-start py-20 md:py-28">
      <SleepyDog />
      <h1 className="mt-8 font-display text-2xl md:text-3xl">This page went for a walk.</h1>
      <p className="mt-3 max-w-[32rem] text-ink-soft">
        The link may be old, or the dog may have found a home. The wall has every dog still waiting.
      </p>
      <Link to="/" className="btn-tag mt-8 text-sm">
        Back to the wall
      </Link>
    </main>
  );
}
