import { defineConfig } from "vitest/config";

// `npm run test:db`: tests against a real MongoDB, for code whose
// correctness depends on the database itself (transactions, conditional
// updates racing each other). src/test/mongoReplicaSet.ts starts a
// throwaway replica set for the run.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.db.test.ts"],
    globalSetup: ["src/test/mongoReplicaSet.ts"],
    // The files share one database, so they run one at a time.
    fileParallelism: false,
    // The first run downloads the MongoDB binary.
    hookTimeout: 120_000,
  },
});
