import { Router } from "express";
import { getAdminSettings, getPaymentInstructions, updateSettings } from "../controllers/settings.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { imageUpload } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { updateSettingsSchema } from "../validators/settings.schemas.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.use(requireAuth);
router.get("/payment-instructions", requireRole("member"), asyncHandler(getPaymentInstructions));
router.get("/admin", requireRole("admin"), asyncHandler(getAdminSettings));
router.patch("/admin", requireRole("admin"), imageUpload.single("qr"), validate({ body: updateSettingsSchema }), asyncHandler(updateSettings));
export default router;
