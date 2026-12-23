import { afterEach, describe, expect, it, vi } from 'vitest';
import { setNodeWidth } from '../../../../src/layers/milkyWay/document/utils/arms/nodes/setNodeWidth';
import { wheelWidthFactor } from '../../../../src/layers/milkyWay/document/utils/arms/nodes/wheelWidthFactor';
import { createWheelGesture } from '../../../../src/utils/input/createWheelGesture';

afterEach(() => vi.useRealTimers());

describe('scroll width', () => {
  it('grows 5% per notch down, in any delta mode, and scrolls back to where it was', () => {
    expect(wheelWidthFactor(100, 0)).toBeCloseTo(1.05);
    expect(wheelWidthFactor(3, 1)).toBeCloseTo(1.05);
    expect(wheelWidthFactor(-100, 0) * wheelWidthFactor(100, 0)).toBeCloseTo(1);
  });

  it('stops where the square drag stops', () => {
    const nodes = [{ angle: 0, radius: 0.5, width: 0.005, contrast: 1 }];
    expect(setNodeWidth(nodes, 0, 0.005 * wheelWidthFactor(-2000, 0))[0]!.width).toBe(0.004);
  });

  it('holds what its first step was on until the wheel is still; a pinch zooms', () => {
    vi.useFakeTimers();
    const ended: string[] = [];
    const gesture = createWheelGesture<string>((on) => ended.push(on));
    expect(gesture.step(false, null)).toBeNull();
    vi.advanceTimersByTime(150);
    expect(gesture.step(false, 'point')).toBeNull();
    vi.advanceTimersByTime(250);
    expect(gesture.step(false, 'point')).toBe('point');
    vi.advanceTimersByTime(150);
    expect(gesture.step(false, null)).toBe('point');
    expect(gesture.step(true, 'point')).toBeNull();
    expect(ended).toEqual(['point']);
  });
});
