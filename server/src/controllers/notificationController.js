import { getAll, getById, updateById } from "../services/repository.js";
import { generateRemindersForUser } from "../jobs/backgroundJobs.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { httpError } from "../utils/httpError.js";

export const getNotifications = asyncHandler(async (req, res) => {
  try {
    await generateRemindersForUser(req.userId);
  } catch (err) {
    console.warn("Reminder generation skipped:", err.message);
  }
  res.json({ notifications: await getAll("notifications", { userId: req.userId }, { createdAt: -1 }) });
});

export const checkReminders = asyncHandler(async (req, res) => {
  const created = await generateRemindersForUser(req.userId);
  res.json({ createdCount: created.length, notifications: created });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await getById("notifications", req.params.id);
  if (!notification || String(notification.userId) !== String(req.userId)) throw httpError(404, "Notification not found");
  res.json({ notification: await updateById("notifications", notification._id, { read: true }) });
});
