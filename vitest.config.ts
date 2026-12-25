// Vitest setup (node_modules/convex/docs/testing/convex-test.mdx):
// "export default defineConfig({ test: { environment: "edge-runtime" } })" — edge-runtime
// matches the Convex runtime, so the pure libs are tested where they will run.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["tests/**/*.test.ts"],
    // The first workflow test in a file pays the cold module load (~4-6 s on Windows).
    testTimeout: 15_000,
    server: { deps: { inline: ["convex-test"] } },
  },
});
