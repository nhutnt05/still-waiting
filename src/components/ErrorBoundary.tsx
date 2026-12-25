// Route error boundary (docs/03 §8 "an error boundary around routes"). Same contract as
// Sentry.ErrorBoundary, without loading the SDK up front: the error goes to reportError().
import { Component, type ReactNode } from "react";
import { reportError } from "@/sentry";

type State = { failed: boolean };

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportError(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="wrap py-24 text-center">
        <h1 className="font-display text-4xl">This page tripped over its leash.</h1>
        <p className="mt-3 text-ink-soft">The error was reported. Reload the page to try again.</p>
        <a href="/" className="mt-6 inline-block font-bold text-tag-deep underline">
          Back to the wall
        </a>
      </main>
    );
  }
}
