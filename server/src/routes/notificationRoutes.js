import { Router } from "express";
import { checkReminders, getNotifications, markNotificationRead } from "../controllers/notificationController.js";
import { requireAuth } from "../middleware/auth.js";

export const notificationRoutes = Router();

notificationRoutes.use(requireAuth);
notificationRoutes.get("/", getNotifications);
notificationRoutes.post("/check-reminders", checkReminders);
notificationRoutes.patch("/:id/read", markNotificationRead);
notificationRoutes.post("/:id/read", markNotificationRead);
