import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    // Tests that need a real database run with `npm run test:db` instead
    // (vitest.db.config.mts), so `npm test` stays fast and offline.
    exclude: [...configDefaults.exclude, "src/**/*.db.test.ts"],
  },
});
