import { Settings } from "../models/Settings.js";

export const defaultSettings = Object.freeze({
  minimumMonthlyAmount: 500,
  cutoffDay: 10,
  dueDay: 10,
  collectionMonths: 3,
  skippedMonths: 1,
  upiId: "",
});

export async function readSettings({ includePrivate = false } = {}) {
  let query = Settings.findOne({ scope: "global" });
  if (includePrivate) query = query.select("+qrPublicId +qrFormat");
  const saved = await query.lean();
  return { ...defaultSettings, ...(saved || {}) };
}
