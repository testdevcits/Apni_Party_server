import { rateLimit } from "express-rate-limit";

export function createRateLimiter({ windowMs, limit, message = "Too many requests. Try again later.", code = "RATE_LIMITED" }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler(req, res) {
      res.status(429).json({ success: false, message, code, requestId: req.id });
    },
  });
}
