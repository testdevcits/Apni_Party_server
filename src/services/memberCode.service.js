import { Counter } from "../models/Counter.js";
import { User } from "../models/User.js";

export async function nextMemberCode() {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const counter = await Counter.findOneAndUpdate(
        { _id: "party-member-code" },
        { $inc: { value: 1 } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      return `AP-${String(counter.value).padStart(6, "0")}`;
    } catch (error) {
      if (error?.code !== 11000 || attempt === 2) throw error;
    }
  }
  throw new Error("Could not allocate a unique member code.");
}

export async function ensureMemberCode(user) {
  if (user.memberCode) return user.memberCode;
  const memberCode = await nextMemberCode();
  const updated = await User.findOneAndUpdate(
    { _id: user._id, $or: [{ memberCode: null }, { memberCode: { $exists: false } }] },
    { $set: { memberCode } },
    { new: true },
  ).select("memberCode").lean();
  if (updated?.memberCode) return updated.memberCode;
  const current = await User.findById(user._id).select("memberCode").lean();
  return current?.memberCode;
}

export async function backfillMemberCodes() {
  const users = await User.find({ $or: [{ memberCode: null }, { memberCode: { $exists: false } }] }).select("_id memberCode").sort({ createdAt: 1, _id: 1 }).lean();
  for (const user of users) await ensureMemberCode(user);
  return users.length;
}
