// Vitest setup (node_modules/convex/docs/testing/convex-test.mdx):
// "export default defineConfig({ test: { environment: "edge-runtime" } })" — edge-runtime
// matches the Convex runtime, so the pure libs are tested where they will run.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
    server: { deps: { inline: ["convex-test"] } },
  },
});
