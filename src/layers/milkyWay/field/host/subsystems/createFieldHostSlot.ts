/**
 * createFieldHostSlot — the lazily held field host: nothing exists until the
 * field part first turns on, and turning it off frees every field GPU
 * resource, so the default `'v1'` renderer pays nothing. Switching back on
 * re-bakes the noise volumes, an accepted cost for a debug switch (spec §11).
 * The host compiles its pipelines asynchronously, so `sync` answers null until
 * it lands, then asks for a frame.
 */
import type { FieldHostSlot } from '../@types/FieldHostSlot';
import type { FieldHostSlotDeps } from '../@types/FieldHostSlotDeps';
import type { GalaxyFieldHost } from '../@types/GalaxyFieldHost';

export function createFieldHostSlot(deps: FieldHostSlotDeps): FieldHostSlot {
  let host: GalaxyFieldHost | null = null;
  let building = false;
  // Bumped by every release, so a build that finishes after the field went off
  // (or the layer was destroyed) is dropped instead of installed.
  let generation = 0;

  function release(): void {
    generation++;
    building = false;
    host?.destroy();
    host = null;
  }

  function build(): void {
    building = true;
    const started = generation;
    void deps.create().then((created) => {
      if (started !== generation) {
        created.destroy();
        return;
      }
      host = created;
      building = false;
      deps.onBuilt();
    });
  }

  return {
    sync(field, dust) {
      if (!field) {
        release();
        return null;
      }
      if (!host) {
        if (!building) build();
        return null;
      }
      host.setTuning(deps.tuningFor(dust));
      host.ensureFresh();
      return host;
    },
    destroy: release,
  };
}
