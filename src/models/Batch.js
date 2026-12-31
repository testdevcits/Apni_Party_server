import mongoose from "mongoose";

const batchSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  startMonth: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  cutoffDate: { type: Date, required: true },
  status: { type: String, enum: ["open", "closed"], default: "open", required: true },
}, { timestamps: true, versionKey: false });

batchSchema.index({ cutoffDate: 1, status: 1 }, { name: "batches_cutoff_status" });
batchSchema.index({ name: 1 }, { unique: true, name: "batch_name_unique" });

export const Batch = mongoose.model("Batch", batchSchema);
