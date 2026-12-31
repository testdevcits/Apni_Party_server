import mongoose from "mongoose";
import { env } from "../../env.js";
import { User } from "../models/User.js";
import { Batch } from "../models/Batch.js";
import { Payment } from "../models/Payment.js";
import { Settings } from "../models/Settings.js";

export async function connectDatabase() {
  mongoose.set("strictQuery", true);
  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== "production",
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 8000,
  });
  // Ensure declared indexes exist before accepting API traffic.
  await Promise.all([User, Batch, Payment, Settings].map((model) => model.createIndexes()));
  return mongoose.connection;
}
