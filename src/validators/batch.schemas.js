import { z } from "zod";
import { paginationSchema } from "./common.schemas.js";

export const listBatchesSchema = paginationSchema.extend({ status: z.enum(["open", "closed"]).optional() });
export const createBatchSchema = z.object({
  name: z.string().trim().min(2).max(80),
  startMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  cutoffDate: z.coerce.date(),
  status: z.enum(["open", "closed"]).default("open"),
});
export const updateBatchSchema = createBatchSchema.partial();
