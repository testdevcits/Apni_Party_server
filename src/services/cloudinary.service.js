import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { cloudinary } from "../config/cloudinary.js";
import { env } from "../../env.js";
import { AppError } from "../utils/AppError.js";

// Keep uploaded images together under the configured Cloudinary root while
// separating payment proof screenshots from the UPI QR used to receive money.
export const IMAGE_FOLDERS = Object.freeze({
  paymentProofs: "payment-screenshots",
  paymentQr: "payment-qr",
});

function uploadBuffer(buffer, publicId, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      resource_type: "image",
      type: "authenticated",
      folder: `${env.CLOUDINARY_FOLDER}/${folder}`,
      public_id: publicId,
      format: "webp",
      overwrite: false,
      unique_filename: false,
      context: { app: "apni-party" },
    }, (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

export async function uploadPrivateImage(file, folder) {
  if (!file?.buffer?.length) throw new AppError(400, "Choose an image to upload.", "IMAGE_REQUIRED");
  let optimized;
  try {
    const image = sharp(file.buffer, { failOn: "error", limitInputPixels: 25_000_000 });
    const metadata = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(metadata.format)) {
      throw new AppError(415, "Upload a JPEG, PNG or WebP image.", "IMAGE_FORMAT_NOT_ALLOWED");
    }
    optimized = await image.rotate().resize(1800, 1800, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(400, "The uploaded file is not a valid image.", "INVALID_IMAGE");
  }
  try {
    const result = await uploadBuffer(optimized, randomUUID(), folder);
    return { publicId: result.public_id, format: result.format || "webp", bytes: result.bytes };
  } catch (error) {
    throw new AppError(502, "Image storage is temporarily unavailable.", "IMAGE_STORAGE_FAILED");
  }
}

export function createPrivateImageUrl(publicId, format = "webp", ttlSeconds = 300) {
  if (!publicId) return null;
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: "image",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + ttlSeconds,
  });
}

export async function deletePrivateImage(publicId) {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: "image", type: "authenticated", invalidate: true });
}
