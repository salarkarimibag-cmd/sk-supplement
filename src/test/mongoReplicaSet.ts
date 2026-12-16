import { MongoMemoryReplSet } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}

/**
 * Vitest global setup for `npm run test:db`: starts a one-node MongoDB
 * replica set in memory (a replica set, like Atlas, so transactions work)
 * and hands its address to the tests as inject("mongoUri"). Stopped, and
 * its data gone, when the run ends.
 */
export default async function setup(project: TestProject) {
  const replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  project.provide("mongoUri", replicaSet.getUri());
  return async () => {
    await replicaSet.stop();
  };
}
