import type { PhoneArgs } from './@types/PhoneArgs';
import { closePhoneTab } from './closePhoneTab';
import { pageTargetsOnOrigins } from './pageTargetsOnOrigins';
import { readLastTarget } from './readLastTarget';
import { withPhone } from './withPhone';

/**
 * Close the tool's last tab, or with `--origin` every page tab on those origins.
 * Tabs of any other origin are the owner's browsing and are never touched.
 */
export async function closeCommand(args: PhoneArgs): Promise<void> {
  await withPhone(async (client) => {
    const { targetInfos } = await client.call<{
      targetInfos: { targetId: string; type: string; url: string }[];
    }>('Target.getTargets');
    const last = readLastTarget();
    const doomed =
      args.origins.length > 0
        ? pageTargetsOnOrigins(targetInfos, args.origins)
        : targetInfos.filter((t) => t.type === 'page' && t.targetId === last);
    for (const t of doomed) await closePhoneTab(client, t.targetId);
    console.log(`closed ${doomed.length} tab${doomed.length === 1 ? '' : 's'}`);
    for (const t of doomed) console.log(`  ${t.url}`);
  });
}
