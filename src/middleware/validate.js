import { AppError } from "../utils/AppError.js";

export function validate({ body, query, params } = {}) {
  return (req, _res, next) => {
    const validated = {};
    for (const [key, schema] of Object.entries({ body, query, params })) {
      if (!schema) continue;
      const parsed = schema.safeParse(req[key]);
      if (!parsed.success) {
        const details = parsed.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
        return next(new AppError(400, "Please check the submitted fields.", "VALIDATION_ERROR", details));
      }
      validated[key] = parsed.data;
    }
    req.validated = validated;
    next();
  };
}
