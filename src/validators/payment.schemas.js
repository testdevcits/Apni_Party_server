import { z } from "zod";
import { monthSchema, paginationSchema } from "./common.schemas.js";

export const listPaymentsSchema = paginationSchema.extend({
  month: monthSchema.optional(),
  batchId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  memberId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  status: z.enum(["awaiting", "verified", "rejected"]).optional(),
  q: z.string().trim().max(80).optional(),
});
const monthListSchema = z.string().transform((value, context) => {
  try { return JSON.parse(value); }
  catch { context.addIssue({ code: z.ZodIssueCode.custom, message: "Months must be a JSON array." }); return z.NEVER; }
}).pipe(z.array(monthSchema).min(1).max(3).refine((months) => new Set(months).size === months.length, "Choose each month once."));
export const submitPaymentSchema = z.object({
  month: monthSchema.optional(),
  months: monthListSchema.optional(),
  amount: z.coerce.number().int().min(1).max(10000000),
  paidAt: z.coerce.date().refine((value) => value <= new Date(), "Payment date cannot be in the future"),
  utr: z.string().trim().min(6).max(80).regex(/^[a-z\d\-]+$/i, "Use letters, numbers or dashes in the UTR"),
}).superRefine((value, context) => {
  if (!value.months?.length && !value.month) context.addIssue({ code: z.ZodIssueCode.custom, path: ["month"], message: "Select one or more collection months." });
  if (!value.months?.length && value.month) value.months = [value.month];
});
export const reviewPaymentSchema = z.object({
  status: z.enum(["verified", "rejected"]),
  reviewNote: z.string().trim().max(500).optional().default(""),
});
