// "Who has waited longest at your shelter?": paste a whole shelter's page (scans.start).
import { useMutation } from "convex/react";
import { useSessionId } from "convex-helpers/react/sessions";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { errorText } from "@/lib/errors";

const EXAMPLE = { label: "Asheville Humane Society", url: "https://www.ashevillehumane.org/adopt/dogs-adopt/" };

export function ShelterScanBox() {
  const start = useMutation(api.scans.start);
  const [sessionId] = useSessionId();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function scan(target: string) {
    if (!target.trim()) {
      setError("Paste the link to a shelter's adoptable-dogs page first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { scanId } = await start({ url: target.trim(), sessionId });
      navigate(`/shelter/${scanId}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      className="w-full"
      onSubmit={(e) => {
        e.preventDefault();
        void scan(url);
      }}
    >
      <label htmlFor="shelter-url" className="mb-2 block text-xs font-bold text-ink-soft">
        Shelter's adoptable-dogs page
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="shelter-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://yourshelter.org/adopt"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby="shelter-url-help"
          className="min-h-[52px] w-full flex-1 rounded-[10px] border border-edge bg-card px-4 text-sm text-ink shadow-[inset_0_1px_2px_rgba(42,36,32,.08)] placeholder:text-ink-soft/70 focus:border-collar focus:outline-none focus-visible:outline-2 focus-visible:outline-collar"
        />
        <button type="submit" className="btn-tag min-h-[52px] text-sm" disabled={busy}>
          {busy ? "Looking…" : "Find who's waited longest"}
        </button>
      </div>
      <div id="shelter-url-help" className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink-soft">Works with shelters on Shelterluv. Try:</span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void scan(EXAMPLE.url)}
          className="rounded-full border border-edge bg-card px-3 py-1.5 text-ink transition-colors hover:border-tag hover:bg-[color-mix(in_srgb,var(--tag)_10%,var(--card))] disabled:opacity-60"
        >
          {EXAMPLE.label}
        </button>
      </div>
      <p role="alert" className="mt-2 min-h-[1.5em] text-xs text-strike-deep">
        {error}
      </p>
    </form>
  );
}
