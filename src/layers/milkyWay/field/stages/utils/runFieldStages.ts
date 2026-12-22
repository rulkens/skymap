import type { FieldRebuilt } from '../@types/FieldRebuilt';
import type { FieldStage } from '../@types/FieldStage';
import type { FieldStageContext } from '../@types/FieldStageContext';
import type { FieldStageLedger } from '../@types/FieldStageLedger';
import { sameFieldKey } from './sameFieldKey';

const tokenOf = (ledger: FieldStageLedger, name: FieldStage['name']): object => {
  let token = ledger.tokens.get(name);
  if (token === undefined) ledger.tokens.set(name, (token = {}));
  return token;
};

/**
 * Runs every row of `phase` in table order: each is wanted and its effective key (its
 * after-edges' tokens, then its own key) moved. A row records into an encoder of its own,
 * submitted before the next row's `key()` is read, so a same-pass downstream row sees the bump.
 * The key and token are recorded only after the row returns: a throw leaves the row owing its
 * work and its downstream unmoved; so does a 'pending' return, which is the row saying its work
 * spans frames.
 */
export function runFieldStages(
  stages: readonly FieldStage[],
  ledger: FieldStageLedger,
  ctx: FieldStageContext,
  phase: FieldStage['phase'],
): FieldRebuilt {
  let rebuilt: FieldRebuilt = {};
  for (const stage of stages) {
    if (stage.phase !== phase || stage.wanted?.(ctx) === false) continue;
    if (stage.after.some((dep) => ledger.pending.has(dep))) continue;
    const key = [...stage.after.map((dep) => tokenOf(ledger, dep)), ...stage.key(ctx)];
    const last = ledger.keys.get(stage.name);
    if (last !== undefined && sameFieldKey(last, key)) continue;

    const encoder = ctx.device.createCommandEncoder({ label: `galaxy:stage:${stage.name}` });
    const result = stage.run(ctx, encoder, key);
    ctx.device.queue.submit([encoder.finish()]);
    if (result === 'pending') {
      ledger.pending.add(stage.name);
      continue;
    }
    ledger.pending.delete(stage.name);
    ledger.keys.set(stage.name, key);
    ledger.tokens.set(stage.name, {});
    if (result) rebuilt = { ...rebuilt, ...result };
  }
  return rebuilt;
}
