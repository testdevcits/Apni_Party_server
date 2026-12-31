import { z } from "zod";

const mobileSchema = z.string().transform((value) => value.replace(/[\s-]/g, "")).pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10 digit Indian mobile number"));
export const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  mobile: mobileSchema,
  password: z.string().min(8).max(72),
});
export const loginSchema = z.object({ mobile: mobileSchema, password: z.string().min(1).max(72) });
