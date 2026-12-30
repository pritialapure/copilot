import { APPLICATION_STATUSES, LEGACY_STATUS_MAP } from "../models/Application.js";
import { create, deleteById, getAll, getById, getOne, updateById } from "../services/repository.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { httpError } from "../utils/httpError.js";

const STATUS_RANK = {
  ELIGIBLE: 0,
  TO_APPLY: 1,
  APPLIED: 2,
  ASSESSMENT: 3,
  INTERVIEW: 4,
  SELECTED: 5,
  REJECTED: 5,
};

function normalizeStatus(status) {
  return LEGACY_STATUS_MAP[status] || status;
}

const STATUS_NOTIFICATION = {
  APPLIED: ["Application submitted", "was marked as Applied."],
  ASSESSMENT: ["Online assessment scheduled", "moved to Assessment stage. Check your placement calendar."],
  INTERVIEW: ["Interview stage", "moved to Interview. Prepare your talking points."],
  SELECTED: ["Selection result", "resulted in Selected! Congratulations."],
  REJECTED: ["Application closed", "was marked Rejected. Capture the learnings and keep going."],
};

async function notifyStatusChange(userId, internshipId, status) {
  const normalized = normalizeStatus(status);
  const message = STATUS_NOTIFICATION[normalized];
  if (!message) return;
  const internship = await getById("internships", internshipId);
  if (!internship) return;
  const label = `${internship.title} at ${internship.company}`;
  await create("notifications", { userId, title: message[0], message: `${label} ${message[1]}` });
}

async function enrichApplications(userId) {
  const applications = await getAll("applications", { userId }, { createdAt: -1 });
  return Promise.all(applications.map(enrichApplication));
}

async function enrichApplication(application) {
  return {
    ...application,
    status: normalizeStatus(application.status),
    internship: await getById("internships", application.internshipId),
  };
}

export const createApplication = asyncHandler(async (req, res) => {
  const { internshipId, status: rawStatus = "TO_APPLY", nextActionDate, notes = "", currentRound = "" } = req.body;
  if (!internshipId || !APPLICATION_STATUSES.includes(rawStatus)) {
    throw httpError(400, "A valid internship and status are required");
  }
  const status = normalizeStatus(rawStatus);
  if (!await getById("internships", internshipId)) throw httpError(404, "Placement drive not found");

  const existing = await getOne("applications", { userId: req.userId, internshipId });
  if (existing) {
    const existingNorm = normalizeStatus(existing.status);
    const shouldProgress = (STATUS_RANK[status] ?? 0) > (STATUS_RANK[existingNorm] ?? 0);
    const data = shouldProgress
      ? { status, ...(status === "APPLIED" && !existing.appliedAt ? { appliedAt: new Date() } : {}) }
      : {};
    const application = Object.keys(data).length ? await updateById("applications", existing._id, data) : existing;
    if (shouldProgress) await notifyStatusChange(req.userId, internshipId, status);
    return res.json({ application: await enrichApplication(application) });
  }

  const application = await create("applications", {
    userId: req.userId,
    internshipId,
    status,
    currentRound,
    nextActionDate: nextActionDate || undefined,
    notes,
    ...(status === "APPLIED" ? { appliedAt: new Date() } : {}),
  });
  await create("notifications", {
    userId: req.userId,
    title: "Drive tracked",
    message: "A placement drive was added to your tracker.",
  });
  if (STATUS_NOTIFICATION[status]) await notifyStatusChange(req.userId, internshipId, status);
  res.status(201).json({ application: await enrichApplication(application) });
});

export const getApplications = asyncHandler(async (req, res) => {
  res.json({ applications: await enrichApplications(req.userId) });
});

export const updateApplication = asyncHandler(async (req, res) => {
  const application = await getById("applications", req.params.id);
  if (!application || String(application.userId) !== String(req.userId)) {
    throw httpError(404, "Application not found");
  }
  const { status: rawStatus, nextActionDate, notes, currentRound, resultNotes } = req.body;
  if (rawStatus && !APPLICATION_STATUSES.includes(rawStatus)) {
    throw httpError(400, "Invalid application status");
  }
  const status = rawStatus ? normalizeStatus(rawStatus) : undefined;
  const prevStatus = normalizeStatus(application.status);

  const data = {};
  if (typeof notes === "string") data.notes = notes;
  if (typeof currentRound === "string") data.currentRound = currentRound;
  if (typeof resultNotes === "string") data.resultNotes = resultNotes;
  if (nextActionDate !== undefined) data.nextActionDate = nextActionDate || null;
  if (status && status !== prevStatus) {
    data.status = status;
    if (status === "APPLIED" && !application.appliedAt) data.appliedAt = new Date();
  }
  const updated = await updateById("applications", application._id, data);
  if (status && status !== prevStatus) await notifyStatusChange(req.userId, application.internshipId, status);
  res.json({ application: await enrichApplication(updated) });
});

export const deleteApplication = asyncHandler(async (req, res) => {
  const application = await getById("applications", req.params.id);
  if (!application || String(application.userId) !== String(req.userId)) {
    throw httpError(404, "Application not found");
  }
  await deleteById("applications", application._id);
  res.json({ success: true, id: application._id });
});
