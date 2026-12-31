import { Batch } from "../models/Batch.js";
import { Payment } from "../models/Payment.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/response.js";

export async function listBatches(req, res) {
  const { page, limit, status } = req.validated.query;
  const filter = status ? { status } : {};
  let includeTotals = req.auth.role === "admin";
  if (req.auth.role === "member") {
    const current = await User.findById(req.auth.userId).select("batchId").lean();
    if (current?.batchId) {
      filter._id = current.batchId;
      includeTotals = true;
    } else {
      // Before approval, members can see only open batch metadata needed to choose a group.
      filter.status = "open";
      delete filter._id;
    }
  }
  const [items, total] = await Promise.all([
    Batch.find(filter).select("name startMonth cutoffDate status createdAt").sort({ cutoffDate: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    Batch.countDocuments(filter),
  ]);
  const ids = items.map((batch) => batch._id);
  let membersByBatch = new Map();
  let totalsByBatch = new Map();
  if (includeTotals && ids.length) {
    const [memberCounts, paymentTotals] = await Promise.all([
      User.aggregate([{ $match: { role: { $in: ["member", "admin"] }, batchId: { $in: ids }, status: "active" } }, { $group: { _id: "$batchId", count: { $sum: 1 } } }]),
      Payment.aggregate([{ $match: { batchId: { $in: ids }, status: "verified" } }, { $group: { _id: "$batchId", collected: { $sum: "$amount" } } }]),
    ]);
    membersByBatch = new Map(memberCounts.map((item) => [String(item._id), item.count]));
    totalsByBatch = new Map(paymentTotals.map((item) => [String(item._id), item.collected]));
  }
  return sendSuccess(res, items.map((batch) => ({
    id: String(batch._id), name: batch.name, startMonth: batch.startMonth, cutoffDate: batch.cutoffDate, status: batch.status,
    ...(includeTotals ? { memberCount: membersByBatch.get(String(batch._id)) || 0, collectedAmount: totalsByBatch.get(String(batch._id)) || 0 } : {}),
  })), { meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function createBatch(req, res) {
  const batch = await Batch.create(req.validated.body);
  return sendSuccess(res, { id: String(batch._id), name: batch.name, startMonth: batch.startMonth, cutoffDate: batch.cutoffDate, status: batch.status }, { status: 201, message: "Batch created." });
}

export async function getBatch(req, res) {
  const batch = await Batch.findById(req.validated.params.id).select("name startMonth cutoffDate status createdAt").lean();
  if (!batch) throw new AppError(404, "Batch not found.", "BATCH_NOT_FOUND");
  if (req.auth.role === "member") {
    const current = await User.findById(req.auth.userId).select("batchId").lean();
    if (!current?.batchId || String(current.batchId) !== String(batch._id)) throw new AppError(403, "Batch details are available after your join request is approved.", "BATCH_DETAILS_NOT_AVAILABLE");
  }
  const [memberCount, paymentTotals] = await Promise.all([
    User.countDocuments({ batchId: batch._id, role: { $in: ["member", "admin"] }, status: "active" }),
    Payment.aggregate([{ $match: { batchId: batch._id, status: "verified" } }, { $group: { _id: null, amount: { $sum: "$amount" } } }]),
  ]);
  return sendSuccess(res, { id: String(batch._id), name: batch.name, startMonth: batch.startMonth, cutoffDate: batch.cutoffDate, status: batch.status, memberCount, collectedAmount: paymentTotals[0]?.amount || 0 });
}

export async function updateBatch(req, res) {
  const batch = await Batch.findByIdAndUpdate(req.validated.params.id, { $set: req.validated.body }, { new: true, runValidators: true }).select("name startMonth cutoffDate status").lean();
  if (!batch) throw new AppError(404, "Batch not found.", "BATCH_NOT_FOUND");
  return sendSuccess(res, { id: String(batch._id), ...batch }, { message: "Batch updated." });
}
