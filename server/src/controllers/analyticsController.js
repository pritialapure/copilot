import { buildAnalytics } from "../agents/feedbackAgent.js";
import { evaluateDriveEligibility } from "../services/eligibilityService.js";
import { getPlacementDrives } from "../services/driveQuery.js";
import { getAll, getOne } from "../services/repository.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { withDriveDefaults } from "./internshipController.js";
import { withProfileDefaults } from "./profileController.js";

export const getAnalytics = asyncHandler(async (req, res) => {
  const [applications, matches, internships, rawProfile] = await Promise.all([
    getAll("applications", { userId: req.userId }),
    getAll("matches", { userId: req.userId }),
    getPlacementDrives({ postedDate: -1 }),
    getOne("profiles", { userId: req.userId }),
  ]);

  const profile = rawProfile ? withProfileDefaults(rawProfile) : {};
  const eligibilityChecks = internships.map((raw) =>
    evaluateDriveEligibility(profile, withDriveDefaults(raw))
  );

  res.json({
    analytics: buildAnalytics({
      applications,
      matches,
      internships,
      profile,
      eligibilityChecks,
    }),
  });
});
