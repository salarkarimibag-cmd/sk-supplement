import mongoose, { Schema } from "mongoose";
import { addRateLimitIndexes } from "@/models/rateLimitIndexes";

export interface Subscriber {
  email: string;
  ip: string;
  deviceId: string;
  // Set while the sign-up waits for its emailed link to be used (see
  // src/lib/newsletter.ts): the link's SHA-256 hash and when it expires.
  // Both are removed on confirmation. Subscribers from before double opt-in
  // never had them, and count as confirmed like anyone without them.
  confirmTokenHash?: string;
  confirmExpiresAt?: Date;
  confirmedAt?: Date;
  createdAt: string;
}

const SubscriberSchema = new Schema<Subscriber>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    ip: { type: String, required: true },
    deviceId: { type: String, required: true },
    confirmTokenHash: { type: String, unique: true, sparse: true },
    confirmExpiresAt: { type: Date },
    confirmedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

addRateLimitIndexes(SubscriberSchema);

// MongoDB deletes a sign-up nobody confirmed once its link has expired.
// Confirmed subscribers have no confirmExpiresAt, so this never touches
// them. The TTL monitor runs about once a minute, so queries still check
// confirmExpiresAt themselves.
SubscriberSchema.index({ confirmExpiresAt: 1 }, { expireAfterSeconds: 0 });

// Avoids Mongoose's "Cannot overwrite model" error when this module is
// re-evaluated on every hot reload in dev.
export const SubscriberModel =
  mongoose.models.Subscriber ?? mongoose.model("Subscriber", SubscriberSchema);
