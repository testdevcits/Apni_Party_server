import { Payment } from "../models/Payment.js";
import { User } from "../models/User.js";
import { Batch } from "../models/Batch.js";
import { readSettings } from "../services/settings.service.js";
import { monthIsCollecting } from "../services/batch.service.js";
import { createPrivateImageUrl, deletePrivateImage, IMAGE_FOLDERS, uploadPrivateImage } from "../services/cloudinary.service.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/response.js";

const publicPayment = (payment, includeAdminFields = false) => ({
  id: String(payment._id),
  member: payment.memberId ? { id: String(payment.memberId._id), name: payment.memberId.name } : null,
  batch: payment.batchId ? { id: String(payment.batchId._id), name: payment.batchId.name } : null,
  month: payment.month,
  allocations: payment.allocations?.length ? payment.allocations : [{ month: payment.month, amount: payment.amount }],
  amount: payment.amount,
  paidAt: payment.paidAt,
  status: payment.status,
  createdAt: payment.createdAt,
  ...(includeAdminFields ? { utr: payment.utr, reviewNote: payment.reviewNote || "" } : {}),
});

export async function listPayments(req, res) {
  const { page, limit, month, batchId, memberId, status, q } = req.validated.query;
  const filter = {};
  if (month) filter.$or = [{ month }, { "allocations.month": month }];
  if (batchId) filter.batchId = batchId;
  if (memberId) filter.memberId = memberId;
  if (status) filter.status = status;
  if (q) {
    const matches = await User.find({ role: "member", $text: { $search: q } }).select("_id").limit(200).lean();
    const matchingIds = matches.map((user) => String(user._id));
    filter.memberId = memberId
      ? (matchingIds.includes(String(memberId)) ? memberId : { $in: [] })
      : { $in: matches.map((user) => user._id) };
  }
  if (req.auth.role === "member") {
    const current = await User.findById(req.auth.userId).select("batchId").lean();
    if (current?.batchId) filter.batchId = current.batchId;
    else filter.memberId = req.auth.userId;
  }
  const includeAdminFields = req.auth.role === "admin";
  const projection = `memberId batchId month allocations amount paidAt status createdAt${includeAdminFields ? " utr reviewNote" : ""}`;
  const [items, total] = await Promise.all([
    Payment.find(filter).select(projection).sort({ paidAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate({ path: "memberId", select: "name" }).populate({ path: "batchId", select: "name" }).lean(),
    Payment.countDocuments(filter),
  ]);
  return sendSuccess(res, items.map((payment) => publicPayment(payment, includeAdminFields)), { meta: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function submitPayment(req, res) {
  if (!req.file) throw new AppError(400, "Upload a payment screenshot to submit proof.", "RECEIPT_REQUIRED");
  const [member, settings] = await Promise.all([
    User.findOne({ _id: req.auth.userId, role: { $in: ["member", "admin"] }, status: "active" }).select("name batchId").lean(),
    readSettings(),
  ]);
  if (!member?.batchId) throw new AppError(409, "Your account is not assigned to a batch.", "MEMBER_BATCH_MISSING");
  const batch = await Batch.findById(member.batchId).select("startMonth status").lean();
  if (!batch) throw new AppError(409, "Your batch could not be found.", "BATCH_NOT_FOUND");
  const { months, amount, paidAt, utr } = req.validated.body;
  const monthlyAmount = amount / months.length;
  if (!Number.isInteger(monthlyAmount) || monthlyAmount < settings.minimumMonthlyAmount) {
    throw new AppError(400, `Total amount must cover at least ₹${settings.minimumMonthlyAmount} for each selected month.`, "MONTHLY_AMOUNT_TOO_LOW");
  }
  if (months.some((month) => !monthIsCollecting(batch.startMonth, month, settings.collectionMonths, settings.skippedMonths))) {
    throw new AppError(400, "One or more selected months are outside this batch's collection months.", "MONTH_NOT_COLLECTING");
  }
  const pending = await Payment.findOne({ memberId: member._id, status: "awaiting", $or: [{ month: { $in: months } }, { "allocations.month": { $in: months } }] }).select("_id").lean();
  if (pending) throw new AppError(409, "A payment for one of these months is already awaiting verification.", "MONTH_PAYMENT_AWAITING");
  const verified = await Payment.find({ memberId: member._id, status: "verified", $or: [{ month: { $in: months } }, { "allocations.month": { $in: months } }] }).select("month amount allocations").lean();
  const alreadyCovered = new Set(verified.flatMap((item) => item.allocations?.length ? item.allocations.filter((allocation) => allocation.amount >= settings.minimumMonthlyAmount).map((allocation) => allocation.month) : item.amount >= settings.minimumMonthlyAmount ? [item.month] : []));
  if (months.some((month) => alreadyCovered.has(month))) throw new AppError(409, "One or more selected months already meet the minimum contribution.", "MONTH_ALREADY_PAID");
  const receipt = await uploadPrivateImage(req.file, IMAGE_FOLDERS.paymentProofs);
  try {
    const allocations = months.map((month) => ({ month, amount: monthlyAmount }));
    const payment = await Payment.create({ memberId: member._id, batchId: member.batchId, month: months[0], allocations, amount, paidAt, utr, receiptPublicId: receipt.publicId, receiptFormat: receipt.format, status: "awaiting", method: "upi" });
    return sendSuccess(res, { id: String(payment._id), month: payment.month, allocations: payment.allocations, amount: payment.amount, paidAt: payment.paidAt, status: payment.status }, { status: 201, message: "Payment submitted for verification." });
  } catch (error) {
    await deletePrivateImage(receipt.publicId).catch((cleanupError) => req.log?.warn({ err: cleanupError }, "Could not remove orphaned payment receipt"));
    throw error;
  }
}

export async function reviewPayment(req, res) {
  const { status, reviewNote } = req.validated.body;
  const payment = await Payment.findOneAndUpdate(
    { _id: req.validated.params.id, status: "awaiting" },
    { $set: { status, reviewNote, reviewedBy: req.auth.userId, reviewedAt: new Date() } },
    { new: true, runValidators: true },
  ).select("memberId batchId month allocations amount paidAt status createdAt").populate({ path: "memberId", select: "name" }).populate({ path: "batchId", select: "name" }).lean();
  if (!payment) {
    const exists = await Payment.exists({ _id: req.validated.params.id });
    throw new AppError(exists ? 409 : 404, exists ? "This payment was already reviewed." : "Payment not found.", exists ? "PAYMENT_ALREADY_REVIEWED" : "PAYMENT_NOT_FOUND");
  }
  return sendSuccess(res, publicPayment(payment), { message: `Payment ${status}.` });
}

export async function getReceiptUrl(req, res) {
  const payment = await Payment.findById(req.validated.params.id).select("memberId +receiptPublicId +receiptFormat").lean();
  if (!payment) throw new AppError(404, "Payment not found.", "PAYMENT_NOT_FOUND");
  if (req.auth.role !== "admin" && String(payment.memberId) !== req.auth.userId) throw new AppError(403, "You cannot view this payment receipt.", "FORBIDDEN");
  const expiresAt = Math.floor(Date.now() / 1000) + 300;
  const url = createPrivateImageUrl(payment.receiptPublicId, payment.receiptFormat, 300);
  return sendSuccess(res, { url, expiresAt }, { message: "Receipt link generated." });
}
