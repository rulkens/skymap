import { describe, it, expect, vi } from 'vitest';
import { createFieldHostSlot } from '../../../../../../src/layers/milkyWay/field/host/subsystems/createFieldHostSlot';
import type { FieldHostTuning } from '../../../../../../src/layers/milkyWay/field/host/@types/FieldHostTuning';
import type { GalaxyFieldHost } from '../../../../../../src/layers/milkyWay/field/host/@types/GalaxyFieldHost';

const WITH_DUST = { label: 'dust' } as unknown as FieldHostTuning;
const WITHOUT_DUST = { label: 'no dust' } as unknown as FieldHostTuning;

function fakeHost() {
  return {
    setTuning: vi.fn(),
    ensureFresh: vi.fn(),
    destroy: vi.fn(),
  } as unknown as GalaxyFieldHost & {
    setTuning: ReturnType<typeof vi.fn>;
    ensureFresh: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  };
}

/** Lets the slot's `create().then(...)` run. */
const landed = () => new Promise<void>((resolve) => setTimeout(resolve));

function setup() {
  const hosts: ReturnType<typeof fakeHost>[] = [];
  const create = vi.fn(async () => {
    const host = fakeHost();
    hosts.push(host);
    return host;
  });
  const onBuilt = vi.fn();
  const slot = createFieldHostSlot({
    create,
    onBuilt,
    tuningFor: (dust) => (dust ? WITH_DUST : WITHOUT_DUST),
  });
  return { slot, create, onBuilt, hosts };
}

describe('createFieldHostSlot', () => {
  it('starts one build on the first field frame, answers null until it lands, then asks for a frame', async () => {
    const { slot, create, onBuilt, hosts } = setup();
    expect(slot.sync(false, true)).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(slot.sync(true, true)).toBeNull();
    expect(slot.sync(true, true)).toBeNull();
    expect(create).toHaveBeenCalledTimes(1);
    expect(onBuilt).not.toHaveBeenCalled();
    await landed();
    expect(onBuilt).toHaveBeenCalledTimes(1);
    expect(slot.sync(true, true)).toBe(hosts[0]);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('destroys a host that lands after the field part turned off', async () => {
    const { slot, onBuilt, hosts } = setup();
    slot.sync(true, true);
    slot.sync(false, true);
    await landed();
    expect(hosts[0]!.destroy).toHaveBeenCalledTimes(1);
    expect(onBuilt).not.toHaveBeenCalled();
    expect(slot.sync(false, true)).toBeNull();
  });

  it('destroys when the field part turns off, and recreates when it returns', async () => {
    const { slot, create, hosts } = setup();
    slot.sync(true, true);
    await landed();
    slot.sync(false, true);
    expect(hosts[0]!.destroy).toHaveBeenCalledTimes(1);
    slot.sync(true, true);
    await landed();
    expect(create).toHaveBeenCalledTimes(2);
    expect(hosts[1]!.destroy).not.toHaveBeenCalled();
  });

  it('re-tunes on every sync with the tuning for the current dust, then steps the ISM chain', async () => {
    const { slot, hosts } = setup();
    slot.sync(true, true);
    await landed();
    slot.sync(true, true);
    slot.sync(true, true);
    slot.sync(true, true);
    const host = hosts[0]!;
    expect(host.setTuning.mock.calls).toEqual([[WITH_DUST], [WITH_DUST], [WITH_DUST]]);
    slot.sync(true, false);
    expect(host.setTuning).toHaveBeenLastCalledWith(WITHOUT_DUST);
    expect(host.ensureFresh).toHaveBeenCalledTimes(4);
    expect(host.setTuning.mock.invocationCallOrder[0]!).toBeLessThan(
      host.ensureFresh.mock.invocationCallOrder[0]!,
    );
  });

  it('destroy releases a live host', async () => {
    const { slot, hosts } = setup();
    slot.sync(true, true);
    await landed();
    slot.destroy();
    expect(hosts[0]!.destroy).toHaveBeenCalledTimes(1);
  });
});
