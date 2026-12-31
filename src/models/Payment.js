import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  memberId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", required: true },
  month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  allocations: { type: [{ month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ }, amount: { type: Number, required: true, min: 1 } }], default: undefined },
  amount: { type: Number, required: true, min: 1, max: 10000000 },
  paidAt: { type: Date, required: true },
  method: { type: String, enum: ["upi"], default: "upi", required: true },
  utr: { type: String, required: true, trim: true, minlength: 6, maxlength: 80 },
  receiptPublicId: { type: String, required: true, select: false },
  receiptFormat: { type: String, default: "webp", select: false },
  status: { type: String, enum: ["awaiting", "verified", "rejected"], default: "awaiting", required: true },
  reviewNote: { type: String, trim: true, maxlength: 500, default: "" },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false });

paymentSchema.index({ utr: 1 }, { unique: true, name: "payment_utr_unique" });
paymentSchema.index({ memberId: 1, month: -1, createdAt: -1 }, { name: "payments_member_month_created" });
paymentSchema.index({ batchId: 1, month: -1, status: 1 }, { name: "payments_batch_month_status" });
paymentSchema.index({ batchId: 1, "allocations.month": 1, status: 1 }, { name: "payments_batch_allocation_status" });
paymentSchema.index({ status: 1, paidAt: -1 }, { name: "payments_status_paidat" });

export const Payment = mongoose.model("Payment", paymentSchema);
