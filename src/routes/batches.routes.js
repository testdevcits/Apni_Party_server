import { Router } from "express";
import { createBatch, getBatch, listBatches, updateBatch } from "../controllers/batches.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { createBatchSchema, listBatchesSchema, updateBatchSchema } from "../validators/batch.schemas.js";
import { idParamsSchema } from "../validators/common.schemas.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.use(requireAuth);
router.get("/", validate({ query: listBatchesSchema }), asyncHandler(listBatches));
router.post("/", requireRole("admin"), validate({ body: createBatchSchema }), asyncHandler(createBatch));
router.get("/:id", validate({ params: idParamsSchema }), asyncHandler(getBatch));
router.patch("/:id", requireRole("admin"), validate({ params: idParamsSchema, body: updateBatchSchema }), asyncHandler(updateBatch));
export default router;
