import { AppError } from "../utils/AppError.js";

export function notFound(req, _res, next) {
  next(new AppError(404, `No route for ${req.method} ${req.originalUrl}`, "ROUTE_NOT_FOUND"));
}

export function errorHandler(error, req, res, _next) {
  let status = error.statusCode || 500;
  let code = error.code || "INTERNAL_ERROR";
  let message = status >= 500 ? "Something went wrong. Please try again." : error.message;
  let details = error.details;

  if (error.type === "entity.parse.failed") {
    status = 400; code = "INVALID_JSON"; message = "Request body contains invalid JSON.";
  } else if (error.type === "entity.too.large") {
    status = 413; code = "REQUEST_TOO_LARGE"; message = "Request body is larger than the allowed limit.";
  } else if (error.name === "ValidationError") {
    status = 400; code = "DATABASE_VALIDATION_ERROR"; message = "Please check the submitted fields.";
    details = Object.values(error.errors).map((entry) => ({ field: entry.path, message: entry.message }));
  } else if (error.code === 11000) {
    status = 409; code = "DUPLICATE_RECORD"; message = "This value is already in use.";
    details = Object.keys(error.keyPattern || {}).map((field) => ({ field, message: "Already exists" }));
  } else if (error.name === "MulterError") {
    status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    code = error.code || "UPLOAD_ERROR";
    message = status === 413 ? "The image is larger than the allowed limit." : "The image could not be uploaded.";
  }

  if (status >= 500) req.log?.error({ err: error, requestId: req.id }, "Unhandled API error");
  return res.status(status).json({ success: false, message, code, ...(details ? { errors: details } : {}), requestId: req.id });
}
