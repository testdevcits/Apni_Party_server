import { Batch } from "../models/Batch.js";
import { AppError } from "../utils/AppError.js";

export async function findBatchForSignup(joinedAt = new Date()) {
  const batch = await Batch.findOne({ status: "open", cutoffDate: { $gte: joinedAt } })
    .sort({ cutoffDate: 1 })
    .select("_id name startMonth cutoffDate status")
    .lean();
  if (!batch) throw new AppError(409, "No open batch is available yet. Please contact the admin.", "NO_OPEN_BATCH");
  return batch;
}

export function monthIsCollecting(startMonth, month, collectionMonths, skippedMonths) {
  const [startYear, startNumber] = startMonth.split("-").map(Number);
  const [year, number] = month.split("-").map(Number);
  const offset = year * 12 + number - (startYear * 12 + startNumber);
  if (offset < 0) return false;
  return offset % (collectionMonths + skippedMonths) < collectionMonths;
}
