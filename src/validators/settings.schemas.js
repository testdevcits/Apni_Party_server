import { z } from "zod";

const booleanInput = z.preprocess((value) => value === "true" ? true : value === "false" ? false : value, z.boolean());
export const updateSettingsSchema = z.object({
  minimumMonthlyAmount: z.coerce.number().int().min(1).max(100000).optional(),
  cutoffDay: z.coerce.number().int().min(1).max(28).optional(),
  dueDay: z.coerce.number().int().min(1).max(28).optional(),
  collectionMonths: z.coerce.number().int().min(1).max(12).optional(),
  skippedMonths: z.coerce.number().int().min(0).max(6).optional(),
  upiId: z.string().trim().max(120).refine((value) => value === "" || /^[^\s@]+@[^\s@]+$/.test(value), "Enter a valid UPI ID").optional(),
  removeQr: booleanInput.optional(),
});
