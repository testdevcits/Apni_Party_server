import { Router } from "express";
import { createRateLimiter } from "../middleware/rateLimit.js";
import { login, logout, me, signup } from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, signupSchema } from "../validators/auth.schemas.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, limit: 12, message: "Too many sign-in attempts. Try again later.", code: "AUTH_RATE_LIMIT" });
router.post("/signup", authLimiter, validate({ body: signupSchema }), asyncHandler(signup));
router.post("/login", authLimiter, validate({ body: loginSchema }), asyncHandler(login));
router.get("/me", requireAuth, asyncHandler(me));
router.post("/logout", requireAuth, asyncHandler(logout));
export default router;
