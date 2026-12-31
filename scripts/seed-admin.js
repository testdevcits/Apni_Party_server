import bcrypt from "bcryptjs";
import { connectDatabase } from "../src/config/database.js";
import { env } from "../env.js";
import { User } from "../src/models/User.js";
import { ensureMemberCode, nextMemberCode } from "../src/services/memberCode.service.js";

if (!env.INITIAL_ADMIN_NAME || !env.INITIAL_ADMIN_MOBILE || !env.INITIAL_ADMIN_PASSWORD) {
  throw new Error("Set INITIAL_ADMIN_NAME, INITIAL_ADMIN_MOBILE and INITIAL_ADMIN_PASSWORD in server/.env before bootstrapping the admin.");
}

await connectDatabase();
const mobile = env.INITIAL_ADMIN_MOBILE.replace(/[\s-]/g, "");
if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error("INITIAL_ADMIN_MOBILE must be a valid 10-digit Indian mobile number.");
if (env.INITIAL_ADMIN_PASSWORD.length < 8) throw new Error("INITIAL_ADMIN_PASSWORD must contain at least 8 characters.");

const existingAdmin = await User.findOne({ role: "admin" }).select("mobile").lean();
if (existingAdmin) {
  if (existingAdmin.mobile !== mobile) throw new Error("An admin already exists with a different mobile number. This app allows exactly one admin; no account was changed.");
  console.info("The configured admin already exists. No records were added or changed.");
} else {
  const existingUser = await User.findOne({ mobile }).select("role").lean();
  if (existingUser) throw new Error("This mobile number is already registered as a member.");
  await User.create({ name: env.INITIAL_ADMIN_NAME, mobile, memberCode: await nextMemberCode(), passwordHash: await bcrypt.hash(env.INITIAL_ADMIN_PASSWORD, 12), role: "admin", status: "active" });
  console.info("The configured admin account was created.");
}
const configuredAdmin = await User.findOne({ mobile }).select("_id memberCode").lean();
await ensureMemberCode(configuredAdmin);
await User.syncIndexes();
await User.db.close();
