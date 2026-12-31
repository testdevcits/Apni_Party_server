import { app } from "../src/app.js";
import { connectDatabase } from "../src/config/database.js";
import { errorHandler } from "../src/middleware/errorHandler.js";

let databasePromise;

async function ensureDatabase() {
  if (!databasePromise) {
    databasePromise = connectDatabase().catch((error) => {
      databasePromise = undefined;
      throw error;
    });
  }
  await databasePromise;
}

export default async function handler(req, res) {
  try {
    await ensureDatabase();
    return app(req, res);
  } catch (error) {
    return errorHandler(error, req, res, () => {});
  }
}
