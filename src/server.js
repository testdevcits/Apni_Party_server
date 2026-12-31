import { app } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "../env.js";
import { backfillMemberCodes } from "./services/memberCode.service.js";

let server;
try {
  await connectDatabase();
  await backfillMemberCodes();
  server = app.listen(env.PORT, () => {
    console.info(`Apni Party API listening on port ${env.PORT}`);
  });
} catch (error) {
  console.error("Server startup failed:", error.message);
  process.exit(1);
}

async function shutdown(signal) {
  console.info(`${signal} received; closing server.`);
  server?.close(async () => {
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
