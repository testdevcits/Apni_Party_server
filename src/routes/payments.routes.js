import { Router } from "express";
import { getReceiptUrl, listPayments, reviewPayment, submitPayment } from "../controllers/payments.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { imageUpload } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { idParamsSchema } from "../validators/common.schemas.js";
import { listPaymentsSchema, reviewPaymentSchema, submitPaymentSchema } from "../validators/payment.schemas.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.use(requireAuth);
router.get("/", validate({ query: listPaymentsSchema }), asyncHandler(listPayments));
router.post("/", requireRole("member", "admin"), imageUpload.single("receipt"), validate({ body: submitPaymentSchema }), asyncHandler(submitPayment));
router.get("/:id/receipt-url", validate({ params: idParamsSchema }), asyncHandler(getReceiptUrl));
router.patch("/:id/review", requireRole("admin"), validate({ params: idParamsSchema, body: reviewPaymentSchema }), asyncHandler(reviewPayment));
export default router;
