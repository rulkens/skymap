import type { Resourced } from '../../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { GalaxyIsmMapGridRadius } from '../@types/GalaxyIsmMapGridRadius';
import type { IsmMapDef } from '../@types/IsmMapDef';

/** rMin/rMax into `mapGrid`: the one log-polar mapping the present, the cartesian bake and the tensor share. */
export function writeIsmMapGrid(ism: Resourced<IsmMapDef>, grid: GalaxyIsmMapGridRadius): void {
  ism.device.queue.writeBuffer(
    ism.resources.mapGrid,
    0,
    new Float32Array([grid.rMin, grid.rMax, 0, 0]),
  );
}
