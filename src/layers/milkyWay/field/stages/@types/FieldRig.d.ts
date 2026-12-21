import type { FieldOverlayRenderer } from '../../overlay/@types/FieldOverlayRenderer';
import type { IsmMapRenderer } from '../../ismMap/@types/IsmMapRenderer';
import type { PlacementRenderer } from '../../placement/@types/PlacementRenderer';
import type { FieldVolumesRenderer } from '../../volumes/@types/FieldVolumesRenderer';
import type { GalaxyFieldRenderer } from '../../@types/GalaxyFieldRenderer';

/** The field's four renderers, made together and handed to the planner, the compute row and the tool. The overlay is the tool's alone, so the app makes none. */
export type FieldRig = {
  readonly field: GalaxyFieldRenderer;
  readonly volumes: FieldVolumesRenderer;
  readonly ism: IsmMapRenderer;
  readonly placement: PlacementRenderer;
  readonly overlay?: FieldOverlayRenderer;
};
