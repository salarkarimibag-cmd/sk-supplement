import mongoose, { type ClientSession } from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

// Next.js reloads route modules on every request in dev and can run many
// serverless invocations in prod, so the connection is cached on `global`
// to avoid opening a new MongoDB connection each time this module loads.
declare global {
  var _mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global._mongoose ?? { conn: null, promise: null };
global._mongoose = cached;

const DB_SERVER_SELECTION_TIMEOUT_MS = 5_000;

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    const MONGODB_URI = process.env.MONGODB_URI;
    if (!MONGODB_URI) {
      throw new Error("MONGODB_URI is not set. Add it to .env.local (see .env.example).");
    }
    // Production keeps the default; local dev and Vercel Preview set
    // MONGODB_DB=sk-supplement-dev so testing never touches real data.
    const dbName = process.env.MONGODB_DB ?? "sk-supplement";
    cached.promise = mongoose.connect(MONGODB_URI, {
      dbName,
      // How long a query waits for a reachable server before failing. The
      // driver's default is 30 s, so during an outage every request (and
      // /api/health) would hang that long; Atlas normally answers in well
      // under a second.
      serverSelectionTimeoutMS: DB_SERVER_SELECTION_TIMEOUT_MS,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Forget the failed attempt so the next request tries again. Otherwise
    // the rejected promise stays cached and every later request fails with
    // the same error until the server restarts, even after MongoDB is back.
    cached.promise = null;
    throw error;
  }
  return cached.conn;
}

/**
 * Runs `work` in a MongoDB transaction: its writes are saved together or not
 * at all, so an order's status can't change without its stock and counts
 * changing with it. Every query inside must be given `session`; one without
 * it runs outside the transaction. Its queries must also run one after
 * another, never in Promise.all (the driver doesn't support that). The driver
 * reruns `work` after a transient error (two transactions writing the same
 * product at once, say), so it must do database work only: send emails and
 * the like after it returns. Needs a replica set, which Atlas always is.
 */
export async function withTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const { connection } = await connectToDatabase();
  return connection.transaction(work);
}
