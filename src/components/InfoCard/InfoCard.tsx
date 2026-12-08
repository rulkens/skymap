/**
 * InfoCard — routes hovered/selected state into the detail and preview cards.
 *
 * Always the same outer wrapper: a tag change across the single↔pair transition
 * remounts the detail card and loses its `<details>` open state on every hover.
 * Dispatch is table-driven (`detailCardFor(DETAIL_CARD, target)`): a new
 * focusable kind is one table row. Slot precedence is the only logic here. On
 * the phone there is no hover, so only the selected target renders, as the bare
 * Detail body for the MobileSheet to wrap.
 */

import { useCallback, useMemo } from 'react';
import type { ReactNode } from 'react';
import cx from 'classnames';
import { targetEq } from '../../services/engine/helpers/targetEq';
import { useIsMobile } from '../../hooks/useIsMobile';
import { detailCardTable } from './detailCardTable';
import { detailCardFor } from '../../utils/infoCard/detailCardFor';
import styles from './InfoCard.module.css';
import type { Layer } from '../../@types/engine/layer/Layer';
import type { FocusableTargetBase } from '../../@types/engine/selection/FocusableTargetBase';

export type InfoCardProps = {
  /** The composed Layers whose selection kinds supply the detail-card arms. */
  layers: readonly Layer<string, unknown>[];
  /** The target under the cursor, or null on empty sky. */
  hovered: FocusableTargetBase | null;
  /** The pinned target, or null. Owns the detail slot; a different hovered target previews beneath. */
  selected: FocusableTargetBase | null;
  /** The pinned card's "Focus" pill. */
  onFocus?: (target: FocusableTargetBase) => void;
  /** The pinned card's Close (×); same as Esc. */
  onClose?: () => void;
};

function InfoCard({ layers, hovered, selected, onFocus, onClose }: InfoCardProps): ReactNode {
  const isMobile = useIsMobile();
  // A missing arm throws on first render, not on the first hover.
  const DETAIL_CARD = useMemo(() => detailCardTable(layers), [layers]);
  // Bound here so a card never rebuilds its target's identity; stable across hover changes.
  const focusSelected = useCallback(() => {
    if (selected !== null) onFocus?.(selected);
  }, [selected, onFocus]);
  const onFocusSelected = onFocus ? focusSelected : undefined;

  if (isMobile) {
    if (selected === null) return null;
    const { Detail } = detailCardFor(DETAIL_CARD, selected);
    return (
      <Detail
        target={selected}
        isPinned
        layout="phone"
        onFocus={onFocusSelected}
        onClose={onClose}
      />
    );
  }

  if (!hovered && !selected) return null;

  // `targetEq` suppresses the redundant preview of an already-pinned target.
  const compactTarget = hovered !== null && !targetEq(hovered, selected) ? hovered : null;
  const Detail = selected ? detailCardFor(DETAIL_CARD, selected).Detail : null;
  const Compact = compactTarget ? detailCardFor(DETAIL_CARD, compactTarget).Compact : null;

  return (
    <div className={cx(styles.root, 'infoCardStack')}>
      {selected && Detail && (
        <Detail target={selected} isPinned onFocus={onFocusSelected} onClose={onClose} />
      )}
      {compactTarget && Compact && <Compact target={compactTarget} />}
    </div>
  );
}

export default InfoCard;
