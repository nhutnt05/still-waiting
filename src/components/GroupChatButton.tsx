// "Send to group chat" (docs/04 §2.3.7), shown only when the iMessage bot is live. Mode B:
// text the dog's link to the bot, it replies with the card, and you forward that into the group.
import { useQuery } from "convex/react";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { copyText, shareUrlFor } from "./ShareButton";

export function GroupChatButton({ slug, name }: { slug: string; name: string }) {
  const bot = useQuery(api.photon.status.status);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!bot?.enabled || !bot.handle) return null;
  const link = shareUrlFor(slug);
  const smsHref = `sms:${encodeURIComponent(bot.handle)}&body=${encodeURIComponent(link)}`;

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="group-chat-help"
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-edge bg-card px-4 text-sm font-bold text-ink transition-colors hover:border-ink-soft"
      >
        <MessageCircle size={16} strokeWidth={1.75} aria-hidden />
        Send to group chat
      </button>
      {open && (
        <div id="group-chat-help" className="mt-3 rounded-[10px] border border-edge bg-paper px-4 py-3 text-sm">
          <p>
            Text {name}'s link to <span className="font-bold">{bot.handle}</span> on iMessage. You'll get {name}'s card
            back, ready to forward into your group. Reply ❤️ there to cheer.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <a href={smsHref} className="btn-tag text-sm">
              Open Messages
            </a>
            <button
              type="button"
              className="link text-sm"
              onClick={async () => {
                if (await copyText(link)) {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }
              }}
            >
              <span aria-live="polite">{copied ? "Link copied" : "Copy the link"}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
