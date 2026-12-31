import { Router } from "express";
import { getMember, getMyMember, listMembers, moveMember, requestBatch, reviewBatchRequest, updateMyMember } from "../controllers/members.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParamsSchema } from "../validators/common.schemas.js";
import { listMembersSchema, moveMemberSchema, requestBatchSchema, reviewBatchRequestSchema, updateMyMemberSchema } from "../validators/member.schemas.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
router.use(requireAuth);
router.get("/me", requireRole("member"), asyncHandler(getMyMember));
router.patch("/me", requireRole("member"), validate({ body: updateMyMemberSchema }), asyncHandler(updateMyMember));
router.post("/me/batch-request", requireRole("member"), validate({ body: requestBatchSchema }), asyncHandler(requestBatch));
router.get("/", validate({ query: listMembersSchema }), asyncHandler(listMembers));
router.patch("/:id/batch-request", requireRole("admin"), validate({ params: idParamsSchema, body: reviewBatchRequestSchema }), asyncHandler(reviewBatchRequest));
router.get("/:id", requireRole("admin"), validate({ params: idParamsSchema }), asyncHandler(getMember));
router.patch("/:id/batch", requireRole("admin"), validate({ params: idParamsSchema, body: moveMemberSchema }), asyncHandler(moveMember));
export default router;
