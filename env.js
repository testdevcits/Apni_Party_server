import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must contain at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("12h"),
  FRONTEND_ORIGINS: z.string().default("http://localhost:5173"),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  CLOUDINARY_FOLDER: z.string().default("apni-party"),
  MAX_RECEIPT_BYTES: z.coerce.number().int().positive().default(5242880),
  INITIAL_ADMIN_NAME: z.string().default("Party Admin"),
  INITIAL_ADMIN_MOBILE: z.string().optional(),
  INITIAL_ADMIN_PASSWORD: z.string().optional(),
}).safeParse(process.env);

if (!envSchema.success) {
  const message = envSchema.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("\n");
  throw new Error(`Invalid server environment:\n${message}`);
}

export const env = Object.freeze({
  ...envSchema.data,
  FRONTEND_ORIGINS: envSchema.data.FRONTEND_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
});
