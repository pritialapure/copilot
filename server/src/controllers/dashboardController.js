import { getAll, getOne } from '../services/repository.js';
import { getPlacementDrives } from '../services/driveQuery.js';
import { evaluateDriveEligibility } from '../services/eligibilityService.js';
import { LEGACY_STATUS_MAP } from '../models/Application.js';
import { withProfileDefaults } from './profileController.js';
import { withDriveDefaults } from './internshipController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';

function computeProfileCompleteness(profile) {
  const checks = [
    { label: 'Full Name', done: Boolean(profile.fullName) },
    { label: 'PRN', done: Boolean(profile.prn) },
    { label: 'College Email', done: Boolean(profile.collegeEmail) },
    { label: 'Phone', done: Boolean(profile.phone) },
    { label: 'Degree & Branch', done: Boolean(profile.degree && profile.branch) },
    { label: 'Graduation Year', done: profile.graduationYear !== null && profile.graduationYear !== undefined },
    { label: 'CGPA', done: profile.cgpa !== null && profile.cgpa !== undefined },
    { label: 'Active Backlogs', done: profile.activeBacklogs !== null && profile.activeBacklogs !== undefined },
    { label: 'Base Resume', done: Boolean(profile.resumeText && profile.resumeText.length > 30) },
  ];
  const completed = checks.filter((c) => c.done).length;
  return {
    percent: Math.round((completed / checks.length) * 100),
    missing: checks.filter((c) => !c.done).map((c) => c.label),
  };
}

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const [rawProfile, rawDrives, rawApplications, customEvents, resumeVersions] = await Promise.all([
    getOne('profiles', { userId: req.userId }),
    getPlacementDrives({ postedDate: -1 }),
    getAll('applications', { userId: req.userId }, { updatedAt: -1 }),
    getAll('placementEvents', { userId: req.userId }, { scheduledAt: 1 }),
    getAll('resumeVersions', { userId: req.userId }),
  ]);

  if (!rawProfile) {
    throw httpError(404, 'Profile not found');
  }

  const profile = withProfileDefaults(rawProfile);
  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const seventyTwoHoursMs = 72 * 60 * 60 * 1000;

  const applications = rawApplications.map((a) => ({
    ...a,
    status: LEGACY_STATUS_MAP[a.status] || a.status,
  }));
  const appByDrive = new Map(applications.map((a) => [String(a.internshipId), a]));
  const resumeByDrive = new Set(resumeVersions.map((r) => String(r.internshipId)));

  const drives = rawDrives.map((raw) => {
    const drive = withDriveDefaults(raw);
    const eligibilityCheck = evaluateDriveEligibility(profile, drive);
    const application = appByDrive.get(String(drive._id)) || null;
    const deadlineMs = drive.deadline ? new Date(drive.deadline).getTime() : null;
    const isDeadlineOpen = deadlineMs === null || deadlineMs >= now;
    const isUrgent = deadlineMs !== null && deadlineMs >= now && deadlineMs - now <= seventyTwoHoursMs;
    const isUpcoming7d = deadlineMs !== null && deadlineMs >= now && deadlineMs - now <= sevenDaysMs;
    const isNew = drive.postedDate && now - new Date(drive.postedDate).getTime() <= sevenDaysMs;

    return {
      ...drive,
      eligibilityCheck,
      application,
      hasTailoredResume: resumeByDrive.has(String(drive._id)),
      isDeadlineOpen,
      isUrgent,
      isUpcoming7d,
      isNew,
    };
  });

  const driveMap = new Map(drives.map((d) => [String(d._id), d]));

  const eligibleDrives = drives.filter((d) => d.eligibilityCheck.status === 'ELIGIBLE' && d.isDeadlineOpen);
  const needsVerificationDrives = drives.filter(
    (d) => d.verificationStatus === 'NEEDS_REVIEW' || d.eligibilityCheck.status === 'NEEDS_VERIFICATION'
  );
  const unappliedOpenDrives = drives.filter((d) => {
    const st = d.application?.status;
    return !['APPLIED', 'ASSESSMENT', 'INTERVIEW', 'SELECTED', 'REJECTED'].includes(st) && d.isDeadlineOpen;
  });

  const upcomingDeadlines = unappliedOpenDrives
    .filter((d) => d.deadline && d.eligibilityCheck.status !== 'NOT_ELIGIBLE')
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

  const submittedApps = applications.filter((a) =>
    ['APPLIED', 'ASSESSMENT', 'INTERVIEW', 'SELECTED', 'REJECTED'].includes(a.status)
  );
  const assessmentApps = applications.filter((a) => a.status === 'ASSESSMENT');
  const interviewApps = applications.filter((a) => a.status === 'INTERVIEW');
  const selectedApps = applications.filter((a) => a.status === 'SELECTED');
  const rejectedApps = applications.filter((a) => a.status === 'REJECTED');

  const upcomingEvents = customEvents
    .filter((e) => e.status === 'UPCOMING' && new Date(e.scheduledAt).getTime() >= now - 3600000)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  const upcomingAssessments = upcomingEvents.filter((e) => e.eventType === 'ASSESSMENT');
  const upcomingInterviews = upcomingEvents.filter((e) =>
    ['TECH_INTERVIEW', 'HR_INTERVIEW', 'ROUND'].includes(e.eventType)
  );

  const profileCompleteness = computeProfileCompleteness(profile);

  // Prioritized "What do I need to do next?" action queue
  const nextActions = [];

  if (profileCompleteness.percent < 100) {
    nextActions.push({
      id: 'complete-profile',
      priority: profileCompleteness.percent < 60 ? 'HIGH' : 'MEDIUM',
      category: 'PROFILE',
      title: `Complete your Student Profile (${profileCompleteness.percent}%)`,
      description: `Missing: ${profileCompleteness.missing.slice(0, 4).join(', ')}${profileCompleteness.missing.length > 4 ? '...' : ''}. Required for accurate eligibility checks and Google Form autofill.`,
      ctaLabel: 'Complete Profile',
      href: '/profile',
    });
  }

  for (const drive of upcomingDeadlines.filter((d) => d.isUrgent).slice(0, 3)) {
    const hoursLeft = Math.max(1, Math.round((new Date(drive.deadline).getTime() - now) / (60 * 60 * 1000)));
    nextActions.push({
      id: `urgent-${drive._id}`,
      priority: 'HIGH',
      category: 'DEADLINE',
      title: `Deadline in ~${hoursLeft}h: ${drive.company} — ${drive.title}`,
      description:
        drive.eligibilityCheck.status === 'ELIGIBLE'
          ? 'You are eligible. Tailor your resume, map form answers, and submit before deadline.'
          : 'Verify extracted eligibility and apply before registration closes.',
      ctaLabel: drive.hasTailoredResume ? 'Review & Apply' : 'Prepare Application',
      href: `/internships/${drive._id}`,
    });
  }

  for (const ev of upcomingEvents.filter((e) => new Date(e.scheduledAt).getTime() - now <= seventyTwoHoursMs).slice(0, 3)) {
    nextActions.push({
      id: `event-${ev._id}`,
      priority: 'HIGH',
      category: ev.eventType,
      title: `Upcoming ${ev.eventType.replace('_', ' ')}: ${ev.title}`,
      description: `${ev.company ? `${ev.company} • ` : ''}${new Date(ev.scheduledAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`,
      ctaLabel: 'Open Calendar',
      href: '/calendar',
    });
  }

  for (const drive of drives.filter((d) => d.verificationStatus === 'NEEDS_REVIEW').slice(0, 2)) {
    nextActions.push({
      id: `verify-${drive._id}`,
      priority: 'MEDIUM',
      category: 'VERIFY',
      title: `Verify extracted email: ${drive.company} — ${drive.title}`,
      description: drive.missingFields?.length
        ? `Confirm missing details (${drive.missingFields.join(', ')}) against the original email.`
        : 'Review extracted criteria and mark the drive verified.',
      ctaLabel: 'Review & Verify',
      href: `/internships/${drive._id}`,
    });
  }

  for (const drive of eligibleDrives.filter((d) => !d.application && !d.isUrgent).slice(0, 2)) {
    nextActions.push({
      id: `apply-${drive._id}`,
      priority: 'MEDIUM',
      category: 'ELIGIBLE',
      title: `Eligible Drive: ${drive.company} — ${drive.title}`,
      description: drive.packageOrStipend
        ? `${drive.packageOrStipend}${drive.location ? ` • ${drive.location}` : ''}`
        : 'Matches your student profile. Prepare your tailored resume and application.',
      ctaLabel: 'Tailor & Apply',
      href: `/internships/${drive._id}`,
    });
  }

  const recentResults = [...selectedApps, ...rejectedApps]
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
    .slice(0, 5)
    .map((app) => {
      const drive = driveMap.get(String(app.internshipId));
      return {
        _id: app._id,
        internshipId: app.internshipId,
        status: app.status,
        company: drive?.company || 'Company',
        title: drive?.title || 'Placement Drive',
        resultNotes: app.resultNotes || '',
        updatedAt: app.updatedAt,
      };
    });

  res.json({
    metrics: {
      totalDrives: drives.length,
      newDrivesCount: drives.filter((d) => d.isNew).length,
      eligibleDrivesCount: eligibleDrives.length,
      needsVerificationCount: needsVerificationDrives.length,
      upcomingDeadlinesCount: upcomingDeadlines.filter((d) => d.isUpcoming7d).length,
      applicationsSubmittedCount: submittedApps.length,
      assessmentsCount: assessmentApps.length + upcomingAssessments.length,
      interviewsCount: interviewApps.length + upcomingInterviews.length,
      selectedCount: selectedApps.length,
      rejectedCount: rejectedApps.length,
      profileCompleteness: profileCompleteness.percent,
    },
    profileCompleteness,
    nextActions: nextActions.slice(0, 8),
    lists: {
      newDrives: drives.slice(0, 5),
      eligibleDrives: eligibleDrives.slice(0, 5),
      upcomingDeadlines: upcomingDeadlines.slice(0, 5),
      upcomingSchedule: upcomingEvents.slice(0, 5),
      recentResults,
    },
  });
});

export default { getDashboardSummary };
