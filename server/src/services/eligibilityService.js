import { normalizeBranchTokens, normalizeDegrees } from './placementEmailParser.js';

const PLACEMENT_STATUS_LABELS = {
  UNPLACED: 'Unplaced',
  INTERNSHIP_OFFER: 'Has Internship Offer',
  PLACED_FTE: 'Placed (Full-Time)',
};

export function evaluateDriveEligibility(profile = {}, drive = {}) {
  const reasons = [];
  const elig = drive.eligibility || {};

  // 1. Degree
  const allowedDegrees = Array.isArray(elig.degrees) ? elig.degrees.filter(Boolean) : [];
  if (allowedDegrees.length > 0) {
    if (!profile.degree) {
      reasons.push({
        criterion: 'Degree',
        status: 'UNVERIFIED',
        detail: `Drive requires ${allowedDegrees.join(', ')}. Add your degree in Student Profile.`,
      });
    } else {
      const studentDegrees = normalizeDegrees(profile.degree);
      const rawDegree = String(profile.degree).trim().toLowerCase();
      const matches =
        studentDegrees.some((d) => allowedDegrees.includes(d)) ||
        allowedDegrees.some((d) => d.toLowerCase() === rawDegree);
      if (matches) {
        reasons.push({
          criterion: 'Degree',
          status: 'PASS',
          detail: `Your degree (${profile.degree}) matches ${allowedDegrees.join(', ')}.`,
        });
      } else {
        reasons.push({
          criterion: 'Degree',
          status: 'FAIL',
          detail: `Requires ${allowedDegrees.join(', ')}; your profile lists ${profile.degree}.`,
        });
      }
    }
  } else {
    reasons.push({
      criterion: 'Degree',
      status: 'PASS',
      detail: 'No specific degree restriction stated.',
    });
  }

  // 2. Branch
  const allowedBranches = Array.isArray(elig.branches) ? elig.branches.filter(Boolean) : [];
  if (allowedBranches.length > 0) {
    if (!profile.branch) {
      reasons.push({
        criterion: 'Branch',
        status: 'UNVERIFIED',
        detail: `Drive is open to ${allowedBranches.join(', ')}. Add your branch in Student Profile.`,
      });
    } else {
      const studentBranches = normalizeBranchTokens(profile.branch);
      const rawBranch = String(profile.branch).trim().toLowerCase();
      const matches =
        studentBranches.some((b) => allowedBranches.includes(b)) ||
        allowedBranches.some((b) => b.toLowerCase() === rawBranch);
      if (matches) {
        reasons.push({
          criterion: 'Branch',
          status: 'PASS',
          detail: `Your branch (${profile.branch}) is eligible (${allowedBranches.join(', ')}).`,
        });
      } else {
        reasons.push({
          criterion: 'Branch',
          status: 'FAIL',
          detail: `Eligible branches are ${allowedBranches.join(', ')}; your branch is ${profile.branch}.`,
        });
      }
    }
  } else if (elig.branchNotes) {
    reasons.push({
      criterion: 'Branch',
      status: 'UNVERIFIED',
      detail: `Branch criteria ("${elig.branchNotes}") needs manual verification.`,
    });
  } else {
    reasons.push({
      criterion: 'Branch',
      status: 'UNVERIFIED',
      detail: 'Eligible branches are not specified in this drive.',
    });
  }

  // 3. Batch / Graduation Year
  const allowedYears = Array.isArray(elig.graduationYears)
    ? elig.graduationYears.map(Number).filter(Number.isFinite)
    : [];
  if (allowedYears.length > 0) {
    if (profile.graduationYear === null || profile.graduationYear === undefined || profile.graduationYear === '') {
      reasons.push({
        criterion: 'Graduation Batch',
        status: 'UNVERIFIED',
        detail: `Drive is for ${allowedYears.join(', ')} batch. Add your graduation year in Student Profile.`,
      });
    } else if (allowedYears.includes(Number(profile.graduationYear))) {
      reasons.push({
        criterion: 'Graduation Batch',
        status: 'PASS',
        detail: `Your batch (${profile.graduationYear}) matches ${allowedYears.join(', ')}.`,
      });
    } else {
      reasons.push({
        criterion: 'Graduation Batch',
        status: 'FAIL',
        detail: `Drive is for ${allowedYears.join(', ')} batch; your profile batch is ${profile.graduationYear}.`,
      });
    }
  } else {
    reasons.push({
      criterion: 'Graduation Batch',
      status: 'PASS',
      detail: 'No batch year restriction stated.',
    });
  }

  // 4. Minimum CGPA
  if (elig.minCgpa !== null && elig.minCgpa !== undefined) {
    if (profile.cgpa === null || profile.cgpa === undefined || profile.cgpa === '') {
      reasons.push({
        criterion: 'CGPA',
        status: 'UNVERIFIED',
        detail: `Minimum CGPA required is ${elig.minCgpa}. Add your CGPA in Student Profile.`,
      });
    } else if (Number(profile.cgpa) >= Number(elig.minCgpa)) {
      reasons.push({
        criterion: 'CGPA',
        status: 'PASS',
        detail: `Your CGPA (${profile.cgpa}) meets the ${elig.minCgpa} cutoff.`,
      });
    } else {
      reasons.push({
        criterion: 'CGPA',
        status: 'FAIL',
        detail: `Minimum CGPA is ${elig.minCgpa}; your CGPA is ${profile.cgpa}.`,
      });
    }
  } else {
    reasons.push({
      criterion: 'CGPA',
      status: 'PASS',
      detail: 'No minimum CGPA cutoff stated in drive.',
    });
  }

  // 5. Active Backlogs
  if (elig.maxActiveBacklogs !== null && elig.maxActiveBacklogs !== undefined) {
    if (profile.activeBacklogs === null || profile.activeBacklogs === undefined || profile.activeBacklogs === '') {
      reasons.push({
        criterion: 'Active Backlogs',
        status: 'UNVERIFIED',
        detail: `Drive allows at most ${elig.maxActiveBacklogs} active backlog(s). Add your backlog count in Student Profile.`,
      });
    } else if (Number(profile.activeBacklogs) <= Number(elig.maxActiveBacklogs)) {
      reasons.push({
        criterion: 'Active Backlogs',
        status: 'PASS',
        detail: `Your active backlogs (${profile.activeBacklogs}) are within the limit (≤ ${elig.maxActiveBacklogs}).`,
      });
    } else {
      reasons.push({
        criterion: 'Active Backlogs',
        status: 'FAIL',
        detail: `Maximum ${elig.maxActiveBacklogs} active backlog(s) allowed; your profile lists ${profile.activeBacklogs}.`,
      });
    }
  } else {
    reasons.push({
      criterion: 'Active Backlogs',
      status: 'PASS',
      detail: 'No active backlog limit stated in drive.',
    });
  }

  // 6. Placement Status Policy
  const restriction = elig.placementRestriction || 'NONE';
  const studentStatus = profile.placementStatus;
  if (restriction === 'UNPLACED_ONLY') {
    if (!studentStatus) {
      reasons.push({
        criterion: 'Placement Policy',
        status: 'UNVERIFIED',
        detail: 'Drive is for unplaced students only. Confirm your placement status in Student Profile.',
      });
    } else if (studentStatus === 'UNPLACED') {
      reasons.push({
        criterion: 'Placement Policy',
        status: 'PASS',
        detail: 'Drive is for unplaced students only and your status is Unplaced.',
      });
    } else {
      reasons.push({
        criterion: 'Placement Policy',
        status: 'FAIL',
        detail: `Only unplaced students can apply; your status is ${PLACEMENT_STATUS_LABELS[studentStatus] || studentStatus}.`,
      });
    }
  } else if (restriction === 'NO_INTERNSHIP_OFFER') {
    if (!studentStatus) {
      reasons.push({
        criterion: 'Placement Policy',
        status: 'UNVERIFIED',
        detail: 'Drive is for students without an internship offer. Confirm your placement status in Student Profile.',
      });
    } else if (studentStatus === 'UNPLACED') {
      reasons.push({
        criterion: 'Placement Policy',
        status: 'PASS',
        detail: 'You do not have an internship or FTE offer.',
      });
    } else {
      reasons.push({
        criterion: 'Placement Policy',
        status: 'FAIL',
        detail: `Restricted to students without an existing internship/placement offer (your status: ${PLACEMENT_STATUS_LABELS[studentStatus] || studentStatus}).`,
      });
    }
  } else if (restriction === 'UNKNOWN') {
    reasons.push({
      criterion: 'Placement Policy',
      status: 'UNVERIFIED',
      detail: 'Placement restriction is unclear; verify from the original email.',
    });
  } else {
    reasons.push({
      criterion: 'Placement Policy',
      status: 'PASS',
      detail: 'No placement-status restriction stated.',
    });
  }

  // 7. Drive Verification Status (do not assume unverified extracted email fields are complete)
  if (drive.verificationStatus === 'NEEDS_REVIEW') {
    reasons.push({
      criterion: 'Drive Verification',
      status: 'UNVERIFIED',
      detail: 'Drive criteria were auto-extracted from email and have not been verified yet.',
    });
  }

  const failed = reasons.filter((r) => r.status === 'FAIL');
  const unverified = reasons.filter((r) => r.status === 'UNVERIFIED');

  let status = 'ELIGIBLE';
  let summary = 'All checked placement criteria match your student profile.';

  if (failed.length > 0) {
    status = 'NOT_ELIGIBLE';
    summary = failed.map((r) => r.detail).join(' ');
  } else if (unverified.length > 0) {
    status = 'NEEDS_VERIFICATION';
    summary = unverified.map((r) => r.detail).join(' ');
  }

  return {
    status,
    reasons,
    summary,
    evaluatedAt: new Date(),
  };
}

export default { evaluateDriveEligibility };
