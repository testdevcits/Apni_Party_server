import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  mobile: { type: String, required: true, trim: true, match: /^[6-9]\d{9}$/ },
  memberCode: { type: String, trim: true, match: /^AP-\d{6,}$/, default: null },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["admin", "member"], default: "member", required: true },
  batchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", default: null },
  requestedBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "Batch", default: null },
  batchRequestStatus: { type: String, enum: ["none", "pending", "rejected"], default: "none", required: true },
  status: { type: String, enum: ["active", "pending", "disabled"], default: "active" },
}, { timestamps: true, versionKey: false });

userSchema.index({ mobile: 1 }, { unique: true, name: "user_mobile_unique" });
userSchema.index({ memberCode: 1 }, { unique: true, partialFilterExpression: { memberCode: { $type: "string" } }, name: "user_member_code_unique" });
userSchema.index({ batchId: 1, status: 1, createdAt: -1 }, { name: "users_batch_status_created" });
userSchema.index({ role: 1, createdAt: -1 }, { name: "users_role_created" });
userSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: "admin" }, name: "single_admin_only" });
userSchema.index({ name: "text" }, { name: "users_name_text" });

export const User = mongoose.model("User", userSchema);
