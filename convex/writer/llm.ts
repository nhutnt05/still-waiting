"use node";
// LLM adapter (docs/03 §1): Anthropic SDK pointed at the user's relay (api.llmsrelay.com).
// The Convex AI Gateway is not used: it needs a paid Convex plan.
// SDK README: `new Anthropic({ apiKey })`, `client.messages.create({ model, max_tokens, system, messages })`,
// response.content is a union, narrow on block.type === "text".
// Notes: the relay ignores structured-output formats, so we send none and parse JSON from text.
// claude-opus-5-5 rejects `temperature` (sampling params removed), so none is sent.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { parseJsonObject } from "../lib/json";
import type { DraftSentence } from "../lib/verify";
import { EXTRACT_SYSTEM, RETRY_NUDGE } from "./prompt";

export const DEFAULT_MODEL = "claude-opus-5-5";

export type LlmConfig = { apiKey: string; baseURL?: string; model?: string };

const DraftSchema = z.object({
  sentences: z
    .array(z.object({ text: z.string().min(1), evidence: z.string() }))
    .min(1)
    .max(8),
});

const ExtractSchema = z.record(z.string(), z.unknown());

function makeClient(cfg: LlmConfig): Anthropic {
  return new Anthropic({
    apiKey: cfg.apiKey,
    baseURL: cfg.baseURL, // relay URL from env; never logged
    timeout: 60_000,
    maxRetries: 1, // the workflow step retries too
  });
}

async function ask(client: Anthropic, model: string, system: string, messages: Anthropic.MessageParam[]) {
  const res = await client.messages.create({ model, max_tokens: 4000, system, messages });
  return res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

/** One JSON reply, validated; one retry with a nudge; null if both fail. */
async function askJson<T>(
  cfg: LlmConfig,
  system: string,
  user: string,
  schema: z.ZodType<T>,
): Promise<T | null> {
  const client = makeClient(cfg);
  const model = cfg.model || DEFAULT_MODEL;
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: user }];
  const first = await ask(client, model, system, messages);
  const parsed = schema.safeParse(parseJsonObject(first));
  if (parsed.success) return parsed.data;
  const second = await ask(client, model, system, [
    ...messages,
    { role: "assistant", content: first },
    { role: "user", content: RETRY_NUDGE },
  ]);
  const again = schema.safeParse(parseJsonObject(second));
  return again.success ? again.data : null;
}

export async function writeDraft(cfg: LlmConfig, system: string, user: string): Promise<DraftSentence[] | null> {
  const out = await askJson(cfg, system, user, DraftSchema);
  return out ? out.sentences : null;
}

export async function extractListing(cfg: LlmConfig, pageText: string): Promise<Record<string, unknown> | null> {
  return askJson(cfg, EXTRACT_SYSTEM, `PAGE TEXT:\n${pageText.slice(0, 40_000)}`, ExtractSchema);
}
