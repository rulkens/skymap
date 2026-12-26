import { memo, useEffect, useState, type ReactNode } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import TraceArmTile from '../TraceArmTile/TraceArmTile';
import styles from './TraceArmList.module.css';

export type TraceArmListProps = {
  readonly curves: readonly GalaxyArmCurve[];
  readonly selected: number | null;
  readonly hover: number | null;
  readonly onSelect: (curve: number) => void;
  readonly onHover: (curve: number | null) => void;
};

/**
 * Arms by their own shapes, the spurs folded below them; pointing at one lights it in the image,
 * and the other way round.
 */
function TraceArmList(props: TraceArmListProps): ReactNode {
  const { curves, selected } = props;
  const [spursOpen, setSpursOpen] = useState(false);
  const spurSelected = selected !== null && curves[selected]?.kind === 'spur';
  useEffect(() => {
    if (spurSelected) setSpursOpen(true);
  }, [spurSelected]);

  const tiles = (spurs: boolean) =>
    curves.map(
      (curve, i) =>
        (curve.kind === 'spur') === spurs && (
          <TraceArmTile
            key={i}
            curve={curve}
            index={i}
            parent={curves.findIndex((c) => c.id === curve.parent) + 1}
            hover={props.hover === i}
            selected={selected === i}
            onSelect={props.onSelect}
            onHover={props.onHover}
          />
        ),
    );
  const spurs = curves.filter((c) => c.kind === 'spur').length;

  return (
    <fieldset className={styles.root}>
      <legend>Arms {curves.length - spurs}</legend>
      <div>
        {curves.length === 0 && <p>None yet. Draw one with a.</p>}
        <ul>{tiles(false)}</ul>
        {spurs > 0 && (
          <details open={spursOpen} onToggle={(e) => setSpursOpen(e.currentTarget.open)}>
            <summary>Spurs {spurs}</summary>
            <ul>{spursOpen && tiles(true)}</ul>
          </details>
        )}
      </div>
    </fieldset>
  );
}

export default memo(TraceArmList);
