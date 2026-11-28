import type { DriverGeometry } from '../../../../@types/engine/camera/DriverGeometry';
import type { PlacedRow } from '../../../../@types/engine/selection/PlacedRow';
import type { EyeInfo } from './EyeInfo';

export type EyeSelectionRow = EyeInfo & { readonly driver: DriverGeometry } & PlacedRow;
