import multer from "multer";
import { env } from "../../env.js";

const acceptedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const storage = multer.memoryStorage();

export const imageUpload = multer({
  storage,
  limits: { fileSize: env.MAX_RECEIPT_BYTES, files: 1, fields: 12 },
  fileFilter: (_req, file, callback) => {
    if (!acceptedImageTypes.has(file.mimetype)) {
      const error = new Error("Upload a JPEG, PNG or WebP image.");
      error.statusCode = 415;
      error.code = "IMAGE_FORMAT_NOT_ALLOWED";
      return callback(error);
    }
    callback(null, true);
  },
});
