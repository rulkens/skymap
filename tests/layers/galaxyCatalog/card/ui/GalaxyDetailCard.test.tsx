// @vitest-environment jsdom
//
// What a famous galaxy's card says about its motion, and the rows it leaves out.

import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import GalaxyDetailCard from '../../../../../src/layers/galaxyCatalog/card/ui/GalaxyDetailCard/GalaxyDetailCard';
import { buildGalaxyInfo } from '../../../../../src/layers/galaxyCatalog/records/present/buildGalaxyInfo';
import { extractGalaxyRow } from '../../../../../src/layers/galaxyCatalog/records/present/extractGalaxyRow';
import { FAMOUS_GALAXY_NAMES } from '../../../../../src/layers/galaxyCatalog/famousGalaxies/data/famousGalaxyNames.generated';
import { makeGalaxyCatalog } from '../../../../fixtures/makeGalaxyCatalog';
import { C_KM_S } from '../../../../../packages/shared/src/utils/math/constants';

afterEach(cleanup);

function cardText(velocityKmS: number): string {
  const cloud = makeGalaxyCatalog(FAMOUS_GALAXY_NAMES.length);
  cloud.positions[0] = 0.77;
  cloud.spectroscopicZ[0] = velocityKmS / C_KM_S;
  const target = buildGalaxyInfo(extractGalaxyRow(cloud, 0, 'famousGalaxy')!);
  return render(createElement(GalaxyDetailCard, { target })).container.textContent!;
}

describe('GalaxyDetailCard, famous galaxy', () => {
  it('says an approaching galaxy comes towards us', () => {
    const text = cardText(-290);
    expect(text).toContain('290 km/s towards us');
    expect(text).toContain('-0.0010');
  });

  it('does not round a small measured redshift away to zero', () => {
    expect(cardText(-3.7)).toContain('-0.000012');
  });

  it('has no velocity, no redshift row and no ObjID when nothing was measured', () => {
    const text = cardText(NaN);
    expect(text).not.toMatch(/km\/s (away|towards)/);
    expect(text).not.toContain('Redshift z');
    expect(text).not.toContain('ObjID');
  });
});
