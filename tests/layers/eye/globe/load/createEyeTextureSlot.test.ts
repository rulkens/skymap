/**
 * An eye texture slot wakes its host once its texture lands (the app's loop sleeps between
 * inputs), and a missing file keeps the stand-in without a refetch on the next frame's ask.
 */
import { beforeEach, expect, it, vi } from 'vitest';
import { createEyeTextureSlot } from '../../../../../src/layers/eye/globe/load/createEyeTextureSlot';
import { HttpError } from '../../../../../packages/shared/src/services/loading/fetchWithProgress';

const texture = () => ({ destroy: vi.fn() }) as unknown as GPUTexture;

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

it('binds the stand-in until the texture lands, then wakes the host once', async () => {
  const standIn = texture();
  const loaded = texture();
  let land!: (value: GPUTexture) => void;
  const load = vi.fn(() => new Promise<GPUTexture>((resolve) => (land = resolve)));
  const requestRender = vi.fn();
  const slot = createEyeTextureSlot('test', standIn, load, requestRender);

  expect(slot.texture()).toBe(standIn);
  expect(slot.loading()).toBe(true);
  land(loaded);
  await vi.waitFor(() => expect(slot.texture()).toBe(loaded));
  expect(slot.loading()).toBe(false);
  expect(load).toHaveBeenCalledOnce();
  expect(requestRender).toHaveBeenCalledOnce();
});

it('keeps the stand-in for a missing file and never fetches it again', async () => {
  const standIn = texture();
  const load = vi.fn(() => Promise.reject(new HttpError(404, 'eye/missing.png')));
  const requestRender = vi.fn();
  const slot = createEyeTextureSlot('test', standIn, load, requestRender);

  slot.texture();
  await vi.waitFor(() => expect(slot.loading()).toBe(false));
  expect(slot.texture()).toBe(standIn);
  expect(load).toHaveBeenCalledOnce();
  expect(requestRender).not.toHaveBeenCalled();
});
