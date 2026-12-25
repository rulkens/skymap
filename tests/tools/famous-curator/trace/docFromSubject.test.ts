import { fake } from '../../../helpers/fake';
import { describe, expect, it } from 'vitest';
import type { DiscGeometry } from '../../../../tools/famous-curator/@types/trace/DiscGeometry';
import type { TraceSubject } from '../../../../tools/famous-curator/@types/trace/TraceSubject';
import { annotationFromDoc } from '../../../../tools/famous-curator/ui/trace/utils/annotationFromDoc';
import { discToPhoto } from '../../../../tools/famous-curator/ui/trace/utils/discToPhoto';
import { docFromSubject } from '../../../../tools/famous-curator/ui/trace/utils/docFromSubject';

const saved: DiscGeometry = { centerPx: [500, 400], radiusPx: 300, paDeg: 20, axisRatio: 0.6 };
const changed: DiscGeometry = { centerPx: [520, 390], radiusPx: 360, paDeg: 75, axisRatio: 0.9 };
const alignment = { rotationDeg: 0, scale: 1 };
const nodes = [0, 0.5, 1].map((angle) => ({ angle, radius: 0.5, width: 0.05, contrast: 0.5 }));
const arm = { id: 'arm-1', look: null, kind: 'arm' as const, parent: null, significance: 1, nodes };

/** A galaxy with one arm saved on `saved`, in an image of `sourceWidth` pixels. */
function subject(sourceWidth: number): TraceSubject {
  const disc = { sourceWidth, sourceHeight: sourceWidth, ...saved };
  const annotation = { version: 3 as const, id: 'm1', disc, alignment, tracer: null, arms: [arm] };
  return fake<TraceSubject>({ id: 'm1', annotation, trace: null });
}

const onPhoto = (disc: DiscGeometry, n: (typeof nodes)[number]) =>
  discToPhoto(disc, alignment, n.radius * Math.cos(n.angle), n.radius * Math.sin(n.angle));

describe('docFromSubject', () => {
  it('keeps saved arms where they lie on the photo when the recipe disk has changed', () => {
    const doc = docFromSubject(subject(1000), 1000, changed, []);
    doc.arms![0]!.nodes.forEach((node, i) => {
      const [x, y] = onPhoto(changed, node);
      const [wasX, wasY] = onPhoto(saved, nodes[i]!);
      expect(x).toBeCloseTo(wasX, 6);
      expect(y).toBeCloseTo(wasY, 6);
    });
  });

  it('leaves them alone on the same disk in an image of another width', () => {
    const half = { centerPx: [250, 200] as const, radiusPx: 150, paDeg: 20, axisRatio: 0.6 };
    expect(docFromSubject(subject(1000), 500, half, []).arms![0]).toBe(arm);
  });

  it('keeps the saved disc for work whose recipe lost its disk', () => {
    const doc = docFromSubject(subject(1000), 1000, null, []);
    expect(doc.drawnDisc).toEqual(saved);
    expect(doc.arms![0]).toBe(arm);
  });
});

describe('annotationFromDoc', () => {
  it('never asks for the file to be removed while it holds arms', () => {
    const doc = { alignment, drawnDisc: null, arms: [arm] };
    expect(annotationFromDoc(doc, subject(1000), null, 1000, 1000)).toBeUndefined();
    expect(
      annotationFromDoc({ alignment, drawnDisc: null }, subject(1000), null, 1000, 1000),
    ).toBeNull();
  });
});
