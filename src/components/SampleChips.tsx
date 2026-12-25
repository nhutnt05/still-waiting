// "or try one:" — three real listing snapshots that run the real writer + verifier right away.
import { useSessionId } from "convex-helpers/react/sessions";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { errorText } from "@/lib/errors";

export function SampleChips() {
  const samples = useQuery(api.samples.list);
  const trySample = useMutation(api.samples.trySample);
  const [sessionId] = useSessionId();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <div id="samples" className="mt-1">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink-soft">or try one:</span>
        {(samples ?? []).map((s) => (
          <button
            key={s.key}
            type="button"
            disabled={busy !== null}
            onClick={async () => {
              setBusy(s.key);
              setError(null);
              try {
                const { jobId } = await trySample({ key: s.key, sessionId });
                navigate(`/new/${jobId}`);
              } catch (err) {
                setError(errorText(err));
                setBusy(null);
              }
            }}
            className="rounded-full border border-edge bg-card px-3 py-1.5 text-ink transition-colors hover:border-tag hover:bg-[color-mix(in_srgb,var(--tag)_10%,var(--card))] disabled:opacity-60"
            title={s.shelterName}
          >
            {busy === s.key ? "Starting…" : s.name}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-strike-deep">
          {error}
        </p>
      )}
    </div>
  );
}
