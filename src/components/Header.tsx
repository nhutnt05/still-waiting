import { Link } from "react-router-dom";
import { PawMark } from "./PawMark";

export function Header() {
  return (
    <header className="wrap flex min-h-16 items-center justify-between py-3">
      <Link to="/" className="flex items-center gap-2 font-display text-lg">
        <PawMark className="h-5 w-5 text-tag" /> Still Waiting
      </Link>
      <nav className="flex items-center gap-5 text-xs md:text-sm">
        <a className="link" href="/#how">
          How it works
        </a>
        <Link className="link" to="/proof">
          Proof
        </Link>
      </nav>
    </header>
  );
}
