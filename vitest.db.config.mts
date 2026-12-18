import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// `npm run test:db`: tests against a real MongoDB, for code whose
// correctness depends on the database itself (transactions, conditional
// updates racing each other). src/test/mongoReplicaSet.ts starts a
// throwaway replica set for the run.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // See src/test/serverOnly.ts.
    alias: { "server-only": fileURLToPath(new URL("./src/test/serverOnly.ts", import.meta.url)) },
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
