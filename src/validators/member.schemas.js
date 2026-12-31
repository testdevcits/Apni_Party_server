import { z } from "zod";
import { paginationSchema } from "./common.schemas.js";

export const listMembersSchema = paginationSchema.extend({
  batchId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  q: z.string().trim().max(80).optional(),
  status: z.enum(["active", "pending", "disabled"]).optional(),
});
export const moveMemberSchema = z.object({ batchId: z.string().regex(/^[a-f\d]{24}$/i) });
export const updateMyMemberSchema = z.object({ name: z.string().trim().min(2).max(80) });
export const requestBatchSchema = z.object({ batchId: z.string().regex(/^[a-f\d]{24}$/i) });
export const reviewBatchRequestSchema = z.object({ status: z.enum(["approved", "rejected"]) });
