import { defineConfig } from "vitest/config";

// Tests run against the built package (lib/), the way a consumer imports it:
// "@howells/hairline" resolves through package.json exports. `pnpm test`
// builds first.
export default defineConfig({
  // Bounded, so parallel sessions on one machine do not starve each other.
  test: {
    fsModuleCache: true,
    include: ["tests/*.test.ts"],
    maxWorkers: 2,
  },
});
