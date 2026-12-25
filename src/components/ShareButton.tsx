// Share a dog: the Web Share sheet on phones, otherwise copy the link (docs/04 §2.3.7).
// The shared link is the OpenGraph page (convex/http.ts /og/:slug) so it unfurls with the photo.
import { Check, Share2 } from "lucide-react";
import { useState } from "react";

const SITE = (import.meta.env.VITE_CONVEX_URL as string | undefined)?.replace(/\.convex\.cloud\/?$/, ".convex.site");

export function shareUrlFor(slug: string): string {
  return SITE ? `${SITE}/og/${encodeURIComponent(slug)}` : `${window.location.origin}/d/${encodeURIComponent(slug)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function ShareButton({
  slug,
  title,
  className = "",
  compact = false,
}: {
  slug: string;
  title: string;
  className?: string;
  compact?: boolean; // icon only below 480px
}) {
  const [copied, setCopied] = useState(false);
  async function onShare() {
    const url = shareUrlFor(slug);
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    if (await copyText(url)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }
  return (
    <button
      type="button"
      onClick={onShare}
      className={`inline-flex items-center justify-center gap-2 shrink-0 rounded-full border border-edge bg-card px-3.5 py-2 text-sm font-bold text-ink transition-colors hover:border-ink-soft ${className}`}
    >
      {copied ? <Check size={16} strokeWidth={2} aria-hidden /> : <Share2 size={16} strokeWidth={1.75} aria-hidden />}
      <span aria-live="polite" className={compact ? "sr-only sm:not-sr-only" : ""}>
        {copied ? "Link copied" : "Share"}
      </span>
    </button>
  );
}
