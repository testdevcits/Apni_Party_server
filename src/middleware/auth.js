import jwt from "jsonwebtoken";
import { env } from "../../env.js";
import { AppError } from "../utils/AppError.js";
import { RevokedToken } from "../models/RevokedToken.js";

export async function requireAuth(req, _res, next) {
  const header = req.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return next(new AppError(401, "Sign in to continue.", "AUTH_REQUIRED"));
  let claims;
  try { claims = jwt.verify(match[1], env.JWT_SECRET); }
  catch {
    return next(new AppError(401, "Your session expired. Sign in again.", "SESSION_INVALID"));
  }
  if (claims.jti && await RevokedToken.exists({ tokenId: claims.jti })) {
    return next(new AppError(401, "This session has been signed out.", "SESSION_REVOKED"));
  }
  req.auth = { userId: claims.sub, role: claims.role, jti: claims.jti, exp: claims.exp };
  return next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.auth) return next(new AppError(401, "Sign in to continue.", "AUTH_REQUIRED"));
  if (!roles.includes(req.auth.role)) return next(new AppError(403, "You do not have access to this action.", "FORBIDDEN"));
  next();
};
