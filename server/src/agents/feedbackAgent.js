const LEGACY_MAP = { SAVED: "ELIGIBLE", PREPARING: "TO_APPLY", OFFER: "SELECTED" };

export function buildAnalytics({ applications, matches, internships, profile, eligibilityChecks = [] }) {
  const normalizedApps = applications.map((a) => ({ ...a, status: LEGACY_MAP[a.status] || a.status }));
  const totalApplications = normalizedApps.length;
  const interviews = normalizedApps.filter((a) => ["ASSESSMENT", "INTERVIEW", "SELECTED"].includes(a.status)).length;
  const offers = normalizedApps.filter((a) => a.status === "SELECTED").length;
  const matchByInternship = new Map(matches.map((match) => [String(match.internshipId), match]));
  const appliedMatches = normalizedApps.map((a) => matchByInternship.get(String(a.internshipId))).filter(Boolean);
  const matchScoreEffectiveness = appliedMatches.length
    ? Math.round(appliedMatches.reduce((sum, m) => sum + m.score, 0) / appliedMatches.length)
    : 0;

  const counts = new Map();
  normalizedApps
    .filter((a) => ["INTERVIEW", "SELECTED"].includes(a.status))
    .forEach((a) => {
      const match = matchByInternship.get(String(a.internshipId));
      match?.matchedSkills?.forEach((skill) => counts.set(skill, (counts.get(skill) || 0) + 1));
    });
  const topPerformingSkills = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([skill, count]) => ({ skill, count }));

  const stageOrder = ["ELIGIBLE", "TO_APPLY", "APPLIED", "ASSESSMENT", "INTERVIEW", "SELECTED", "REJECTED"];
  const byStage = stageOrder.map((stage) => ({
    stage,
    count: normalizedApps.filter((a) => a.status === stage).length,
  }));

  const eligibilityBreakdown = {
    totalDrives: internships.length,
    collegeDrives: internships.filter((d) => d.source === "College Placement Cell").length,
    eligible: eligibilityChecks.filter((c) => c.status === "ELIGIBLE").length,
    notEligible: eligibilityChecks.filter((c) => c.status === "NOT_ELIGIBLE").length,
    needsVerification: eligibilityChecks.filter((c) => c.status === "NEEDS_VERIFICATION").length,
  };

  const recommendationNote = !totalApplications
    ? "Save eligible placement drives to begin tracking your outcomes."
    : offers
      ? "Your placement pipeline is producing selections—repeat the preparation patterns that are working."
      : interviews
        ? "You are converting to assessments and interviews. Keep tailoring resumes and tracking rounds."
        : "Build momentum by verifying eligible drives, tailoring your resume, and submitting before deadlines.";

  return {
    totalApplications,
    interviewRate: totalApplications ? Math.round((interviews / totalApplications) * 100) : 0,
    offerRate: totalApplications ? Math.round((offers / totalApplications) * 100) : 0,
    matchScoreEffectiveness,
    topPerformingSkills,
    byStage,
    eligibilityBreakdown,
    recommendationNote,
  };
}
