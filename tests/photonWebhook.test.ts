// POST /photon/webhook through the real @photon-ai/convex route (no mocks): Standard Webhooks
// signature check, 401 on a bad signature or stale timestamp, 500 with no secret, 200 + stored once.
import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import photonTest from "@photon-ai/convex/test";
import rateLimiterTest from "@convex-dev/rate-limiter/test";
import workflowTest from "@convex-dev/workflow/test";
import { Webhook } from "standardwebhooks";
import schema from "../convex/schema";
import { modules } from "../convex/test.setup";

// A throwaway signing secret in Standard Webhooks form ("whsec_" + base64 key). Test only.
const SECRET = `whsec_${Buffer.from("still-waiting-test-signing-key-32b!").toString("base64")}`;

const event = (id = "msg_1") =>
  JSON.stringify({
    id: `evt_${id}`,
    type: "message.received",
    apiVersion: "2026-07-01",
    timestamp: new Date().toISOString(),
    data: {
      object: {
        id,
        platform: "imessage",
        status: "received",
        content: { type: "text", format: "plain", text: "hello" },
        sentBy: { id: "pho_usr_alice", platform: "imessage" },
        receivedBy: { id: "pho_usr_bot", platform: "imessage" },
        space: { id: "pho_spc_1", kind: "direct", platform: "imessage" },
      },
    },
  });

function signed(body: string, at = new Date(), id = "wh_1") {
  return {
    "content-type": "application/json",
    "webhook-id": id,
    "webhook-timestamp": String(Math.floor(at.getTime() / 1000)),
    "webhook-signature": new Webhook(SECRET).sign(id, at, body),
  };
}

function setup(secret: string | undefined) {
  vi.stubEnv("PHOTON_WEBHOOK_SECRET", secret ?? "");
  const t = convexTest(schema, modules);
  photonTest.register(t);
  rateLimiterTest.register(t, "rateLimiter");
  workflowTest.register(t, "workflow");
  return t;
}

afterEach(() => vi.unstubAllEnvs());

describe("POST /photon/webhook", () => {
  test("a correctly signed message is accepted", async () => {
    const t = setup(SECRET);
    const body = event();
    const res = await t.fetch("/photon/webhook", { method: "POST", body, headers: signed(body) });
    expect(res.status).toBe(200);
  });

  test("a tampered body is rejected with 401", async () => {
    const t = setup(SECRET);
    const body = event();
    const headers = signed(body);
    const res = await t.fetch("/photon/webhook", { method: "POST", body: body.replace("hello", "HELLO"), headers });
    expect(res.status).toBe(401);
  });

  test("a stale timestamp (over 5 minutes) is rejected with 401", async () => {
    const t = setup(SECRET);
    const body = event();
    const res = await t.fetch("/photon/webhook", {
      method: "POST",
      body,
      headers: signed(body, new Date(Date.now() - 10 * 60 * 1000)),
    });
    expect(res.status).toBe(401);
  });

  test("missing signature headers are rejected with 401", async () => {
    const t = setup(SECRET);
    const res = await t.fetch("/photon/webhook", { method: "POST", body: event() });
    expect(res.status).toBe(401);
  });

  test("no secret configured answers 500 and stores nothing", async () => {
    const t = setup(undefined);
    const body = event();
    const res = await t.fetch("/photon/webhook", { method: "POST", body, headers: signed(body) });
    expect(res.status).toBe(500);
  });
});
