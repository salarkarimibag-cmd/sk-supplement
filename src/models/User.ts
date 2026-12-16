import mongoose, { Schema } from "mongoose";

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  isAdmin: boolean;
  // Set when the password is reset; sessions issued before it are rejected
  // (see isSessionStale). Missing on users who never reset their password.
  passwordChangedAt?: Date;
  // Raised by "sign out of every device"; each session cookie carries the
  // value it was issued with and stops working once they differ (see
  // isSessionRevoked). Missing until the first time, which counts as 0.
  sessionVersion?: number;
  createdAt: string;
}

const UserSchema = new Schema<User>(
  {
    fullName: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    passwordHash: { type: String, required: true },
    isAdmin: { type: Boolean, required: true, default: false },
    passwordChangedAt: { type: Date },
    sessionVersion: { type: Number },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Avoids Mongoose's "Cannot overwrite model" error when this module is
// re-evaluated on every hot reload in dev.
export const UserModel = mongoose.models.User ?? mongoose.model("User", UserSchema);
