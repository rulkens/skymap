import { rmSync } from 'node:fs';
import type { CdpClient } from './@types/CdpClient';
import { PHONE_PATHS } from './PHONE_PATHS';
import { readLastTarget } from './readLastTarget';

/** Close tab `targetId`; when it was the remembered last tab, forget it. A tab already gone is fine. */
export async function closePhoneTab(client: CdpClient, targetId: string): Promise<void> {
  await client.call('Target.closeTarget', { targetId }).catch((err: unknown) => {
    console.error(`phone: could not close tab ${targetId} (${String(err)})`);
  });
  if (readLastTarget() === targetId) rmSync(PHONE_PATHS.target, { force: true });
}
