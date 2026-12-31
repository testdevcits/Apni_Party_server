import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { env } from "../../env.js";
import { User } from "../models/User.js";
import { RevokedToken } from "../models/RevokedToken.js";
import { ensureMemberCode, nextMemberCode } from "../services/memberCode.service.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/response.js";

const publicUser = (user, memberCode = user.memberCode) => ({ id: String(user._id), memberCode, name: user.name, mobile: user.mobile, role: user.role, batchId: user.batchId ? String(user.batchId) : null });
const issueToken = (user) => jwt.sign({ role: user.role }, env.JWT_SECRET, { subject: String(user._id), expiresIn: env.JWT_EXPIRES_IN, jwtid: randomUUID() });

export async function signup(req, res) {
  const { name, mobile, password } = req.validated.body;
  const exists = await User.exists({ mobile });
  if (exists) throw new AppError(409, "This mobile number is already registered.", "MOBILE_ALREADY_REGISTERED");
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, mobile, memberCode: await nextMemberCode(), passwordHash, role: "member" });
  const token = issueToken(user);
  return sendSuccess(res, { token, user: publicUser(user), batch: null }, { status: 201, message: "Account created. Choose a batch and send a join request." });
}

export async function login(req, res) {
  const { mobile, password } = req.validated.body;
  const user = await User.findOne({ mobile }).select("+passwordHash name mobile memberCode role batchId status");
  if (!user || user.status !== "active" || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, "Mobile number or password is incorrect.", "INVALID_CREDENTIALS");
  }
  const memberCode = await ensureMemberCode(user);
  return sendSuccess(res, { token: issueToken(user), user: publicUser(user, memberCode) }, { message: "Signed in." });
}

export async function me(req, res) {
  const user = await User.findById(req.auth.userId).select("name mobile memberCode role batchId status createdAt").lean();
  if (!user || user.status !== "active") throw new AppError(401, "This account is not active.", "ACCOUNT_INACTIVE");
  return sendSuccess(res, publicUser(user, await ensureMemberCode(user)));
}

export async function logout(req, res) {
  if (req.auth.jti && req.auth.exp) {
    await RevokedToken.updateOne(
      { tokenId: req.auth.jti },
      { $setOnInsert: { tokenId: req.auth.jti, expiresAt: new Date(req.auth.exp * 1000) } },
      { upsert: true },
    );
  }
  return sendSuccess(res, { loggedOut: true }, { message: "Signed out." });
}
