import { describe, expect, it } from 'vitest';
import { isBodyMapResident } from '../../../../../src/layers/body/textures/present/isBodyMapResident';
import { residentMapsRuntime } from '../../../../helpers/residentMapsRuntime';

describe('isBodyMapResident', () => {
  it('is false with no committed slot and no atlas, so the body stays on the placeholder path', () => {
    const rt = residentMapsRuntime();
    expect(isBodyMapResident(rt, 'mars', 'surface')).toBe(false);
    expect(isBodyMapResident(rt, 'earth', 'horizon')).toBe(false);
  });

  it('counts a committed slot of the same body and kind only', () => {
    const rt = residentMapsRuntime(['mars:surface']);
    expect(isBodyMapResident(rt, 'mars', 'surface')).toBe(true);
    expect(isBodyMapResident(rt, 'mars', 'horizon')).toBe(false);
    expect(isBodyMapResident(rt, 'moon', 'surface')).toBe(false);
  });

  it('counts the atlas placeholder for surface but not for horizon', () => {
    const rt = residentMapsRuntime([], true);
    expect(isBodyMapResident(rt, 'mars', 'surface')).toBe(true);
    expect(isBodyMapResident(rt, 'mars', 'horizon')).toBe(false);
  });
});
