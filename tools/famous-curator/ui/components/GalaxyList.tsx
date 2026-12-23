/** The galaxy list both views show; a row carries whichever marks its view knows of. */
import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';
import type { GalaxyListItem } from '../../@types/GalaxyListItem';
import CheckIcon from '../../../../src/components/icons/CheckIcon/CheckIcon';
import BarIcon from '../../../../packages/shared/src/components/icons/BarIcon/BarIcon';
import DashedCurveIcon from '../../../../packages/shared/src/components/icons/DashedCurveIcon/DashedCurveIcon';
import DustIcon from '../../../../packages/shared/src/components/icons/DustIcon/DustIcon';
import ProgressIcon from '../../../../packages/shared/src/components/icons/ProgressIcon/ProgressIcon';

export type GalaxyListProps = {
  galaxies: ReadonlyArray<GalaxyListItem>;
  activeId: string | undefined;
  onSelect: (id: string) => void;
};

const STATUS = { new: 'untouched', started: 'started', done: 'done' } as const;

export const GalaxyList = memo(function GalaxyList(props: GalaxyListProps) {
  const [query, setQuery] = useState('');
  const active = useRef<HTMLLIElement>(null);
  // A block body: newer Chrome returns a Promise here, which React would call as the cleanup.
  useEffect(() => {
    active.current?.scrollIntoView?.({ block: 'nearest' });
  }, [props.activeId]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length === 0) return props.galaxies;
    return props.galaxies.filter((g) => g.names.some((n) => n.toLowerCase().includes(q)));
  }, [props.galaxies, query]);
  return (
    <div className="curator-galaxy-list-wrap">
      <input
        className="curator-galaxy-list__search"
        type="search"
        placeholder="Search…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search galaxies"
      />
      <ul className="curator-galaxy-list" role="list">
        {filtered.map((g, at) => {
          // Fall back to raw id if names array is empty — should never happen
          // with valid API data, but guards against malformed seeds.
          const allNames = g.names.length > 0 ? g.names : [g.id];
          const [primary, ...aliases] = allNames;
          const isActive = g.id === props.activeId;
          const heading = g.group !== filtered[at - 1]?.group && g.group;
          const row = (
            <li
              key={g.id}
              ref={isActive ? active : undefined}
              data-galaxy-id={g.id}
              data-status={g.status}
              data-curated={String(g.curated)}
              aria-current={isActive ? 'true' : undefined}
              onClick={() => props.onSelect(g.id)}
            >
              {g.status && (
                <span className="curator-galaxy-list__status" title={STATUS[g.status]}>
                  <ProgressIcon size={14} state={g.status} />
                </span>
              )}
              <span className="curator-galaxy-list__name">
                {primary}
                {aliases.map((n) => (
                  // Middle dot (·) separator — same glyph used elsewhere for
                  // attribution chips.  Render each alias in its own muted
                  // span so CSS can style the divider + text uniformly.
                  <span key={n} className="curator-galaxy-list__alias">
                    {' · '}
                    {n}
                  </span>
                ))}
              </span>
              {g.hasDisk &&
                // Tilted ellipse glyph standing in for a disk seen at an angle —
                // a quick at-a-glance marker that this galaxy's disk geometry is
                // calibrated.  Sits before the curated check so the two badges
                // read left-to-right in pipeline order (disk set, then exported).
                // Title distinguishes a deprojected (face-on corrected) disk from
                // a flat one so the curator can tell the two states apart on hover.
                (() => {
                  const label = g.diskDeproject
                    ? 'Has calibrated disk (deprojected)'
                    : 'Has calibrated disk (flat)';
                  return (
                    <span
                      className="curator-galaxy-list__disk"
                      title={label}
                      aria-label={label}
                      data-testid="disk-indicator"
                    >
                      <BarIcon size={13} />
                    </span>
                  );
                })()}
              {g.hasDust && (
                <span className="curator-galaxy-list__disk" title="has a dust map">
                  <DustIcon size={13} />
                </span>
              )}
              {g.hasTrace && (
                <span className="curator-galaxy-list__disk" title="has an automatic trace">
                  <DashedCurveIcon size={13} />
                </span>
              )}
              {g.curated && (
                <span className="curator-galaxy-list__check" aria-label="curated">
                  <CheckIcon size={13} />
                </span>
              )}
            </li>
          );
          return heading ? (
            <Fragment key={g.id}>
              <li className="curator-galaxy-list__group" role="presentation">
                {heading}
              </li>
              {row}
            </Fragment>
          ) : (
            row
          );
        })}
      </ul>
    </div>
  );
});
