import { describe, expect, it } from 'vitest';
import { discToPhoto } from '../../../../tools/famous-curator/ui/trace/utils/discToPhoto';
import { photoToDisc } from '../../../../tools/famous-curator/ui/trace/utils/photoToDisc';
import { faceOnFrame } from '../../../../tools/famous-curator/ui/trace/utils/faceOnFrame';
import { skyFrame } from '../../../../tools/famous-curator/ui/trace/utils/skyFrame';
import { unwrappedFrame } from '../../../../tools/famous-curator/ui/trace/utils/unwrappedFrame';
import { majorAxisHandle, minorAxisHandle } from '../../../../tools/famous-curator/ui/diskOverlay';

const disc = { centerPx: [400, 300] as const, radiusPx: 200, paDeg: 35, axisRatio: 0.4 };
const none = { rotationDeg: 0, scale: 1 };

describe('trace frames', () => {
  it('puts the disc axes where the crop tool draws its handles', () => {
    const recipe = { ...disc, centerPx: [400, 300] as [number, number], deproject: true };
    const major = discToPhoto(disc, none, 1, 0);
    const minor = discToPhoto(disc, none, 0, 1);
    majorAxisHandle(recipe).forEach((v, i) => expect(major[i]).toBeCloseTo(v));
    minorAxisHandle(recipe, disc.axisRatio).forEach((v, i) => expect(minor[i]).toBeCloseTo(v));
  });

  it('inverts the photo mapping under an alignment', () => {
    const alignment = { rotationDeg: 110, scale: 1.3 };
    const back = photoToDisc(disc, alignment, ...discToPhoto(disc, alignment, 0.3, -0.7));
    expect(back[0]).toBeCloseTo(0.3);
    expect(back[1]).toBeCloseTo(-0.7);
  });

  it.each([
    ['sky', skyFrame(disc, { rotationDeg: 40, scale: 0.8 }, 800, 600)],
    ['face-on', faceOnFrame(1000, 1.25)],
    ['unwrapped', unwrappedFrame(1000, 1500, 90)],
  ])('%s returns the point it was given, on the turn asked for', (_, frame) => {
    const angle = 7.5; // beyond one turn, as a wound arm is
    const at = frame.fromPanel(...frame.toPanel(angle, 0.6), angle + 1);
    expect(at.angle).toBeCloseTo(angle);
    expect(at.radius).toBeCloseTo(0.6);
  });

  it('draws a logarithmic spiral straight in the unwrapped frame', () => {
    const frame = unwrappedFrame(1000, 1500, 0);
    const points = [0, 1, 2].map((a) => frame.toPanel(a, 0.1 * Math.exp(0.35 * a)));
    expect(points[1]![1] - points[0]![1]).toBeCloseTo(points[2]![1] - points[1]![1]);
  });
});
