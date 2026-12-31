import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema({
  scope: { type: String, default: "global", enum: ["global"] },
  minimumMonthlyAmount: { type: Number, default: 500, min: 1, max: 100000 },
  cutoffDay: { type: Number, default: 10, min: 1, max: 28 },
  dueDay: { type: Number, default: 10, min: 1, max: 28 },
  collectionMonths: { type: Number, default: 3, min: 1, max: 12 },
  skippedMonths: { type: Number, default: 1, min: 0, max: 6 },
  upiId: { type: String, default: "", trim: true, maxlength: 120 },
  qrPublicId: { type: String, default: "", select: false },
  qrFormat: { type: String, default: "webp", select: false },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true, versionKey: false });

settingsSchema.index({ scope: 1 }, { unique: true, name: "settings_scope_unique" });
export const Settings = mongoose.model("Settings", settingsSchema);
