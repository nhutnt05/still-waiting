import { Link } from "react-router-dom";
import { PawMark } from "@/components/PawMark";

export function NotFound() {
  return (
    <main className="wrap flex flex-col items-start py-24">
      <PawMark className="h-10 w-10 text-tag" />
      <h1 className="mt-6 font-display text-2xl">This page went for a walk.</h1>
      <p className="mt-3 text-ink-soft">The link may be old, or the dog may have found a home.</p>
      <Link to="/" className="btn-tag mt-8 text-sm">
        Back to the wall
      </Link>
    </main>
  );
}
