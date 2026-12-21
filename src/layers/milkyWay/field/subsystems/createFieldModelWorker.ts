import type { FieldModelReply } from '../@types/FieldModelReply';
import type { GalaxyFieldModel } from '../@types/GalaxyFieldModel';
import type { GalaxyFieldMixtureInput } from '../mixture/@types/GalaxyFieldMixtureInput';
import { reuseEqualInput } from '../model/utils/reuseEqualInput';
import { createGalaxyFieldModel } from './createGalaxyFieldModel';

/**
 * The field-model task's body, with its state in this closure: the node graph, the previous input
 * (for deep-equal reuse) and the last reply. A request whose `base` is that reply's `seq` gets only
 * the outputs that moved; any other `base` (a dropped reply, a first request) gets every output.
 * The reply is a copy: the pool transfers a result's buffers, which would otherwise detach the
 * arrays the graph still serves from its cache.
 */
export function createFieldModelWorker(): (
  input: GalaxyFieldMixtureInput,
  base: number,
) => FieldModelReply {
  const graph = createGalaxyFieldModel();
  // A random base: a respawned worker restarts here, so a base minted by its predecessor cannot
  // match a seq of its own and is answered in full.
  const epoch = Math.floor(Math.random() * 2 ** 30);
  let previousInput: GalaxyFieldMixtureInput | null = null;
  let last: { readonly seq: number; readonly model: GalaxyFieldModel } | null = null;

  return (input, base) => {
    previousInput = reuseEqualInput(previousInput, input);
    const model = graph(previousInput);
    const since = last !== null && last.seq === base ? last.model : null;
    const changed = Object.fromEntries(
      (Object.keys(model) as (keyof GalaxyFieldModel)[])
        .filter((key) => since === null || since[key] !== model[key])
        .map((key) => [key, model[key]]),
    );
    const seq = (last?.seq ?? epoch) + 1;
    last = { seq, model };
    return { seq, changed: structuredClone(changed) };
  };
}
