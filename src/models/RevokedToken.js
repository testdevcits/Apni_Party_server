import mongoose from "mongoose";

const revokedTokenSchema = new mongoose.Schema({
  tokenId: { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true, versionKey: false });

revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "revoked_tokens_ttl" });

export const RevokedToken = mongoose.model("RevokedToken", revokedTokenSchema);
