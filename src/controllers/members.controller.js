import { User } from "../models/User.js";
import { Batch } from "../models/Batch.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/response.js";
import { ensureMemberCode } from "../services/memberCode.service.js";


export async function listMembers(req, res) {
  const { page, limit, batchId, q, status } = req.validated.query;
  const filter = { role: { $in: ["member", "admin"] } };
  if (req.auth.role === "member") {
    const current = await User.findById(req.auth.userId).select("batchId").lean();
    if (current?.batchId) filter.batchId = current.batchId;
    else filter._id = req.auth.userId;
  }
  if (batchId && req.auth.role === "admin") filter.batchId = batchId;
  if (status) filter.status = status;
  if (q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { $text: { $search: q } },
      { name: { $regex: `^${escaped}`, $options: "i" } },
      { mobile: { $regex: `^${escaped}` } },
      { memberCode: { $regex: `^${escaped.toUpperCase()}` } },
    ];
  }
  const projection = req.auth.role === "admin" ? "name mobile memberCode batchId status createdAt" : "name memberCode batchId status createdAt";
  const [items, total] = await Promise.all([
    User.find(filter).select(`${projection} requestedBatchId batchRequestStatus`).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).populate({ path: "batchId", select: "name" }).populate({ path: "requestedBatchId", select: "name startMonth cutoffDate status" }).lean(),
    User.countDocuments(filter),
  ]);
  const codedItems = await Promise.all(items.map(async (user) => ({ id: String(user._id), memberCode: await ensureMemberCode(user), name: user.name, ...(req.auth.role === "admin" ? { mobile: user.mobile } : {}), batch: user.batchId ? { id: String(user.batchId._id), name: user.batchId.name } : null, batchRequestStatus: user.batchRequestStatus, requestedBatch: user.requestedBatchId ? { id: String(user.requestedBatchId._id), name: user.requestedBatchId.name, status: user.requestedBatchId.status } : null, status: user.status, joinedAt: user.createdAt })));
  return sendSuccess(res, codedItems, {
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function getMyMember(req, res) {
  const user = await User.findById(req.auth.userId).select("name mobile memberCode batchId requestedBatchId batchRequestStatus status createdAt").populate({ path: "batchId", select: "name startMonth cutoffDate status" }).populate({ path: "requestedBatchId", select: "name startMonth cutoffDate status" }).lean();
  if (!user) throw new AppError(404, "Member not found.", "MEMBER_NOT_FOUND");
  return sendSuccess(res, { id: String(user._id), memberCode: await ensureMemberCode(user), name: user.name, mobile: user.mobile, status: user.status, batchRequestStatus: user.batchRequestStatus, requestedBatch: user.requestedBatchId, joinedAt: user.createdAt, batch: user.batchId });
}

export async function requestBatch(req, res) {
  const member = await User.findOne({ _id: req.auth.userId, role: "member", status: "active" });
  if (!member) throw new AppError(404, "Member not found.", "MEMBER_NOT_FOUND");
  if (member.batchId) throw new AppError(409, "You are already assigned to a batch.", "ALREADY_ASSIGNED");
  if (member.batchRequestStatus === "pending") throw new AppError(409, "Your batch request is already waiting for review.", "BATCH_REQUEST_PENDING");
  const batch = await Batch.findOne({ _id: req.validated.body.batchId, status: "open" }).select("_id name");
  if (!batch) throw new AppError(404, "Open batch not found.", "BATCH_NOT_FOUND");
  member.requestedBatchId = batch._id;
  member.batchRequestStatus = "pending";
  await member.save();
  return sendSuccess(res, { id: String(member._id), memberCode: await ensureMemberCode(member), batchRequestStatus: member.batchRequestStatus, requestedBatch: { id: String(batch._id), name: batch.name } }, { status: 201, message: "Batch request sent to the fund manager." });
}

export async function reviewBatchRequest(req, res) {
  const member = await User.findOne({ _id: req.validated.params.id, role: "member", batchRequestStatus: "pending" }).populate({ path: "requestedBatchId", select: "name status" });
  if (!member) throw new AppError(404, "Pending batch request not found.", "BATCH_REQUEST_NOT_FOUND");
  const requestedBatch = member.requestedBatchId;
  if (req.validated.body.status === "approved") {
    if (!requestedBatch || requestedBatch.status !== "open") throw new AppError(409, "Requested batch is no longer open.", "BATCH_NOT_OPEN");
    member.batchId = requestedBatch._id;
    member.batchRequestStatus = "none";
  } else {
    member.batchRequestStatus = "rejected";
  }
  member.requestedBatchId = null;
  await member.save();
  return sendSuccess(res, { id: String(member._id), memberCode: await ensureMemberCode(member), status: req.validated.body.status, batch: req.validated.body.status === "approved" ? { id: String(requestedBatch._id), name: requestedBatch.name } : null }, { message: `Batch request ${req.validated.body.status}.` });
}

export async function updateMyMember(req, res) {
  const user = await User.findOneAndUpdate(
    { _id: req.auth.userId, role: "member", status: "active" },
    { $set: { name: req.validated.body.name } },
    { new: true, runValidators: true },
  ).select("name mobile memberCode batchId status createdAt").populate({ path: "batchId", select: "name startMonth cutoffDate status" }).lean();
  if (!user) throw new AppError(404, "Member not found.", "MEMBER_NOT_FOUND");
  return sendSuccess(res, { id: String(user._id), memberCode: await ensureMemberCode(user), name: user.name, mobile: user.mobile, status: user.status, joinedAt: user.createdAt, batch: user.batchId }, { message: "Profile updated." });
}

export async function getMember(req, res) {
  const user = await User.findOne({ _id: req.validated.params.id, role: { $in: ["member", "admin"] } }).select("name mobile memberCode batchId status createdAt").populate({ path: "batchId", select: "name startMonth cutoffDate status" }).lean();
  if (!user) throw new AppError(404, "Member not found.", "MEMBER_NOT_FOUND");
  return sendSuccess(res, { id: String(user._id), memberCode: await ensureMemberCode(user), name: user.name, mobile: user.mobile, batch: user.batchId, status: user.status, joinedAt: user.createdAt });
}

export async function moveMember(req, res) {
  const [user, batch] = await Promise.all([
    User.findOne({ _id: req.validated.params.id, role: { $in: ["member", "admin"] } }),
    Batch.findOne({ _id: req.validated.body.batchId, status: "open" }).select("_id name"),
  ]);
  if (!user) throw new AppError(404, "Member not found.", "MEMBER_NOT_FOUND");
  if (!batch) throw new AppError(404, "Open batch not found.", "BATCH_NOT_FOUND");
  user.batchId = batch._id;
  user.requestedBatchId = null;
  user.batchRequestStatus = "none";
  await user.save();
  return sendSuccess(res, { id: String(user._id), name: user.name, batch: { id: String(batch._id), name: batch.name } }, { message: "Member assigned to batch." });
}
