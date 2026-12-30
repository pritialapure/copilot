import { env } from '../config/env.js';
import { getAll } from './repository.js';

export function isEmailPlacementDrive(drive) {
  if (!drive) return false;
  if (env.SEED_SAMPLE_DATA) return true;
  return (
    drive.source === 'College Placement Cell' ||
    Boolean(drive.sourceMessageId) ||
    Boolean(drive.ingestedAt) ||
    Boolean(drive.emailReference?.rawText) ||
    Boolean(drive.emailReference?.subject)
  );
}

export async function getPlacementDrives(sort = { postedDate: -1 }) {
  const all = await getAll('internships', {}, sort);
  return all.filter(isEmailPlacementDrive);
}

export default { isEmailPlacementDrive, getPlacementDrives };
