// The main action: paste a shelter's adoption link, start the pipeline (dogs.submitUrl).
import { useMutation } from "convex/react";
import { useSessionId } from "convex-helpers/react/sessions";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { errorText } from "@/lib/errors";

export function PasteBox() {
  const submit = useMutation(api.dogs.submitUrl);
  const [sessionId] = useSessionId();
  const navigate = useNavigate();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) {
      setError("Paste the link to a dog's adoption page first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { jobId, slug } = await submit({ url: url.trim(), sessionId });
      navigate(slug ? `/d/${slug}` : `/new/${jobId}`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="w-full">
      <label htmlFor="listing-url" className="mb-2 block text-xs font-bold text-ink-soft">
        Adoption page link
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="listing-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://…/adopt/biscuit"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "listing-url-error" : undefined}
          className="min-h-[52px] w-full flex-1 rounded-[10px] border border-edge bg-card px-4 text-sm text-ink shadow-[inset_0_1px_2px_rgba(42,36,32,.08)] placeholder:text-ink-soft/70 focus:border-collar focus:outline-none focus-visible:outline-2 focus-visible:outline-collar"
        />
        <button type="submit" className="btn-tag min-h-[52px] text-sm" disabled={busy}>
          {busy ? "Heading over…" : "Let them speak"}
        </button>
      </div>
      <p id="listing-url-error" role="alert" className="mt-2 min-h-[1.5em] text-xs text-strike-deep">
        {error}
      </p>
    </form>
  );
}
