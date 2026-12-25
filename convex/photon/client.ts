// The one Photon component client for the app (@photon-ai/convex, Photon Beta).
// README: "export const photon = new PhotonComponent(components.photon, { onTurn: internal.agent.respond })".
// Project id and API key come from the typed env (convex.config.ts). The webhook secret is left to
// the component, which reads PHOTON_WEBHOOK_SECRET on every request, so a rotated secret applies at
// once and an unset one answers 500.
import { PhotonComponent } from "@photon-ai/convex";
import { components, internal } from "../_generated/api";
import { env } from "../_generated/server";

export const photon: PhotonComponent = new PhotonComponent(components.photon, {
  onTurn: internal.photon.inbound.handle,
  // "immediate" (default): every message is its own turn. Our replies are cheap (no LLM per reply).
  mode: "immediate",
  projectId: env.PHOTON_PROJECT_ID,
  apiKey: env.PHOTON_API_KEY,
  baseUrl: env.PHOTON_BASE_URL || undefined,
});

/** Sending works only with a project id and API key. */
export function photonCanSend(): boolean {
  return Boolean(env.PHOTON_PROJECT_ID && env.PHOTON_API_KEY);
}
