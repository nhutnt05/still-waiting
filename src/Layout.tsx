// Page frame. Restyled to the kennel-card design in P5 (docs/04_FRONTEND_DESIGN_SPEC.md).
import { ReactNode } from "react";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col">
      <header className="border-b">
        <nav className="container flex min-h-16 items-center">
          <a href="/" className="text-base font-semibold">
            Still Waiting
          </a>
        </nav>
      </header>
      <main className="flex grow flex-col">{children}</main>
    </div>
  );
}
