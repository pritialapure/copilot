import { discoverInternships } from "../agents/discoveryAgent.js";
import { scoreInternship } from "../agents/matchingAgent.js";
import { evaluateDriveEligibility } from "../services/eligibilityService.js";
import { withProfileDefaults } from "../controllers/profileController.js";
import { withDriveDefaults } from "../controllers/internshipController.js";
import { getPlacementDrives } from "../services/driveQuery.js";
import { create, getAll, getOne, updateById, upsert } from "../services/repository.js";

export function startQueues() {
  return null;
}

async function syncInternshipsJob() {
  const internships = await discoverInternships({ skills: [], preferences: { roles: [] } });
  await Promise.all(
    internships.map((internship) =>
      upsert("internships", { title: internship.title, company: internship.company }, internship, internship)
    )
  );
}

async function recalculateMatchesJob() {
  const [profiles, internships] = await Promise.all([getAll("profiles"), getPlacementDrives({ postedDate: -1 })]);
  await Promise.all(
    profiles.flatMap((profile) =>
      internships.map(async (internship) => {
        const match = await scoreInternship(profile, internship);
        await upsert(
          "matches",
          { userId: profile.userId, internshipId: internship._id },
          { userId: profile.userId, internshipId: internship._id, ...match },
          match
        );
      })
    )
  );
}

export async function generateRemindersForUser(userId) {
  const now = Date.now();
  const windowMs = 48 * 60 * 60 * 1000;
  const createdNotifications = [];

  const [internships, applications, events, rawProfile] = await Promise.all([
    getPlacementDrives({ postedDate: -1 }),
    getAll("applications", { userId }),
    getAll("placementEvents", { userId }),
    getOne("profiles", { userId }),
  ]);

  const profile = rawProfile ? withProfileDefaults(rawProfile) : null;
  const appByDrive = new Map(applications.map((a) => [String(a.internshipId), a]));

  // 1. Upcoming custom PlacementEvents within 48h
  for (const ev of events) {
    if (ev.status !== "UPCOMING" || ev.reminderSent) continue;
    const msLeft = new Date(ev.scheduledAt).getTime() - now;
    if (msLeft > 0 && msLeft <= windowMs) {
      const hoursLeft = Math.max(1, Math.round(msLeft / (60 * 60 * 1000)));
      const message = `${ev.title}${ev.company ? ` (${ev.company})` : ""} is in ~${hoursLeft}h.`;
      if (!(await getOne("notifications", { userId, message }))) {
        const notif = await create("notifications", {
          userId,
          title: `Upcoming ${ev.eventType.replace("_", " ").toLowerCase()}`,
          message,
        });
        createdNotifications.push(notif);
      }
      await updateById("placementEvents", ev._id, { reminderSent: true });
    }
  }

  // 2. Drive deadlines within 48h (unless already applied/closed/not eligible)
  for (const rawDrive of internships) {
    if (!rawDrive.deadline) continue;
    const msLeft = new Date(rawDrive.deadline).getTime() - now;
    if (msLeft <= 0 || msLeft > windowMs) continue;

    const app = appByDrive.get(String(rawDrive._id));
    if (app && ["APPLIED", "ASSESSMENT", "INTERVIEW", "SELECTED", "REJECTED", "OFFER"].includes(app.status)) {
      continue;
    }

    if (profile) {
      const check = evaluateDriveEligibility(profile, withDriveDefaults(rawDrive));
      if (check.status === "NOT_ELIGIBLE") continue;
    }

    const hoursLeft = Math.max(1, Math.round(msLeft / (60 * 60 * 1000)));
    const message = `Deadline in ~${hoursLeft}h for ${rawDrive.company} — ${rawDrive.title}.`;
    if (!(await getOne("notifications", { userId, message }))) {
      const notif = await create("notifications", {
        userId,
        title: "Placement deadline approaching",
        message,
      });
      createdNotifications.push(notif);
    }
  }

  // 3. 7-day follow-up reminders for applied drives
  for (const application of applications) {
    if (application.status !== "APPLIED") continue;
    if (now - new Date(application.appliedAt || application.updatedAt).getTime() < 7 * 86400000) continue;
    const internship = internships.find((item) => String(item._id) === String(application.internshipId));
    const message = `Follow up on ${internship?.title || "this application"} at ${internship?.company || "the company"}.`;
    if (!(await getOne("notifications", { userId, message }))) {
      const notif = await create("notifications", {
        userId,
        title: "Application follow-up reminder",
        message,
      });
      createdNotifications.push(notif);
    }
  }

  return createdNotifications;
}

async function notifyUsersJob() {
  const users = await getAll("users");
  for (const user of users) {
    await generateRemindersForUser(user._id);
  }
}

export function startCronJobs() {
  setInterval(() => recalculateMatchesJob().catch(console.error), 24 * 60 * 60 * 1000).unref();
  setInterval(() => notifyUsersJob().catch(console.error), 60 * 60 * 1000).unref();
}

export async function runStartupJobs() {
  await Promise.allSettled([recalculateMatchesJob(), notifyUsersJob()]);
}
