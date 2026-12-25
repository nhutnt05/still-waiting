// Is the iMessage bot live? The card shows "Send to group chat" only when it is (docs/04 §2.3.7),
// with the bot's handle so people know where to text the link (Mode B: DM the bot).
import { v } from "convex/values";
import { env, query } from "../_generated/server";

export const status = query({
  args: {},
  returns: v.object({ enabled: v.boolean(), handle: v.union(v.string(), v.null()) }),
  handler: async () => {
    const enabled = Boolean(
      env.PHOTON_PROJECT_ID &&
        env.PHOTON_API_KEY &&
        env.PHOTON_WEBHOOK_SECRET &&
        env.PHOTON_BOT_HANDLE &&
        env.PUBLIC_APP_URL,
    );
    return { enabled, handle: enabled ? (env.PHOTON_BOT_HANDLE ?? null) : null };
  },
});
