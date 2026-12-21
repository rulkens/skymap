/**
 * AppIcon — the CosmoMap icon filling the page, from the same drawing as the site's favicon
 * (website utils/cosmoMapIcon): Apple's icon grid on macOS, a full-bleed rounded tile on Windows.
 */

import type { ReactNode } from 'react';
import type { MarkDrawing } from '../../../../../website/src/@types/MarkDrawing';
import { cosmoMapIcon } from '../../../../../website/src/utils/cosmoMapIcon';
import styles from './AppIcon.module.css';

export type AppIconProps = {
  readonly platform: 'mac' | 'win';
  readonly drawing: MarkDrawing;
};

function AppIcon({ platform, drawing }: AppIconProps): ReactNode {
  const svg = cosmoMapIcon(platform === 'mac' ? 'mac' : 'rounded', drawing);
  return (
    <img className={styles.root} src={`data:image/svg+xml,${encodeURIComponent(svg)}`} alt="" />
  );
}

export default AppIcon;
