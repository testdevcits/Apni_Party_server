import { Settings } from "../models/Settings.js";
import { createPrivateImageUrl, deletePrivateImage, IMAGE_FOLDERS, uploadPrivateImage } from "../services/cloudinary.service.js";
import { defaultSettings, readSettings } from "../services/settings.service.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/response.js";

const settingsView = (saved, qrUrl = null) => ({
  minimumMonthlyAmount: saved.minimumMonthlyAmount,
  cutoffDay: saved.cutoffDay,
  dueDay: saved.dueDay,
  collectionMonths: saved.collectionMonths,
  skippedMonths: saved.skippedMonths,
  upiId: saved.upiId,
  qrUrl,
  updatedAt: saved.updatedAt || null,
});

export async function getPaymentInstructions(_req, res) {
  const saved = await readSettings({ includePrivate: true });
  const qrUrl = saved.qrPublicId ? createPrivateImageUrl(saved.qrPublicId, saved.qrFormat, 600) : null;
  return sendSuccess(res, settingsView({ ...defaultSettings, ...saved }, qrUrl));
}

export async function getAdminSettings(_req, res) {
  const saved = await readSettings({ includePrivate: true });
  const qrUrl = saved.qrPublicId ? createPrivateImageUrl(saved.qrPublicId, saved.qrFormat, 600) : null;
  return sendSuccess(res, settingsView({ ...defaultSettings, ...saved }, qrUrl));
}

export async function updateSettings(req, res) {
  const input = req.validated.body;
  if (!Object.keys(input).length && !req.file) throw new AppError(400, "Provide a setting or QR image to update.", "SETTINGS_EMPTY");
  const previous = await readSettings({ includePrivate: true });
  const update = { ...input, updatedBy: req.auth.userId };
  delete update.removeQr;
  let uploaded;
  if (req.file) {
    uploaded = await uploadPrivateImage(req.file, IMAGE_FOLDERS.paymentQr);
    update.qrPublicId = uploaded.publicId;
    update.qrFormat = uploaded.format;
  } else if (input.removeQr) {
    update.qrPublicId = "";
    update.qrFormat = "webp";
  }
  let saved;
  try {
    saved = await Settings.findOneAndUpdate({ scope: "global" }, { $set: update, $setOnInsert: { scope: "global" } }, { upsert: true, new: true, runValidators: true }).select("+qrPublicId +qrFormat").lean();
  } catch (error) {
    if (uploaded) await deletePrivateImage(uploaded.publicId).catch(() => {});
    throw error;
  }
  const replacedQr = uploaded || input.removeQr;
  if (replacedQr && previous.qrPublicId) await deletePrivateImage(previous.qrPublicId).catch((error) => req.log?.warn({ err: error }, "Could not delete old QR image"));
  const qrUrl = saved.qrPublicId ? createPrivateImageUrl(saved.qrPublicId, saved.qrFormat, 600) : null;
  return sendSuccess(res, settingsView(saved, qrUrl), { message: "Payment settings saved." });
}
