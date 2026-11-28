import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { EyeEnvironmentEntry } from '../../@types/eye/EyeEnvironmentEntry';

/** The baked environments listed by `<envDir>/environments.json`, or null when no index exists yet. */
export function readEyeEnvironmentIndex(envDir: string): EyeEnvironmentEntry[] | null {
  const indexPath = join(envDir, 'environments.json');
  if (!existsSync(indexPath)) return null;
  const parsed = JSON.parse(readFileSync(indexPath, 'utf8')) as {
    environments?: EyeEnvironmentEntry[];
  };
  if (!Array.isArray(parsed.environments)) throw new Error(`${indexPath}: no "environments" array`);
  return parsed.environments;
}
