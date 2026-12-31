import express from "express";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { createRateLimiter } from "./middleware/rateLimit.js";
import apiRoutes from "./routes/index.js";
import { env } from "../env.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import { sendSuccess } from "./utils/response.js";
import { AppError } from "./utils/AppError.js";

export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);
app.use(helmet({ crossOriginResourcePolicy: { policy: "same-site" } }));
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || env.FRONTEND_ORIGINS.includes(origin)) return callback(null, true);
    return callback(new AppError(403, "Origin is not allowed by CORS.", "CORS_ORIGIN_DENIED"));
  },
}));
app.use(pinoHttp({ redact: ["req.headers.authorization", "req.headers.cookie", "req.body.password"] }));
app.use(express.json({ limit: "32kb", strict: true }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.use(createRateLimiter({ windowMs: 60_000, limit: 300 }));

app.get("/healthz", (_req, res) => sendSuccess(res, { status: "ok", service: "apni-party-api" }, { message: "Healthy" }));
app.use("/api/v1", apiRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
