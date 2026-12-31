import { Router } from "express";
import authRoutes from "./auth.routes.js";
import memberRoutes from "./members.routes.js";
import batchRoutes from "./batches.routes.js";
import paymentRoutes from "./payments.routes.js";
import settingsRoutes from "./settings.routes.js";

const router = Router();
router.use("/auth", authRoutes);
router.use("/members", memberRoutes);
router.use("/batches", batchRoutes);
router.use("/payments", paymentRoutes);
router.use("/settings", settingsRoutes);
export default router;
