import type { EyeRetinaOctBand } from '../../@types/retinaOct/EyeRetinaOctBand';

// Fresh, unstained tissue, not a stain convention: the neural retina is a translucent, milky
// pinkish grey whose whiteness is its backscatter, so its four bands share one tint and the scan's
// own intensity draws them apart (retinaLayers.wesl `scanBrightness`); only the pigmented layers
// keep a colour of their own. [S] a published colour or measurement, [M] a modelling choice.
/** EYE_RETINA_OCT_BANDS — the bands between the OCT's six boundaries (`retina-oct.json`
 *  `layers.names`), inner to outer: band k lies between boundary k and k + 1, the last one the
 *  choroid under BM. `albedo` is where the scan is brightest; the macular pigment tints the inner
 *  three near the fovea (retinaLayers.wesl). */
export const EYE_RETINA_OCT_BANDS = [
  {
    label: 'Nerve fibres, ganglion cells, inner plexiform',
    albedo: [0.8, 0.64, 0.65],
    source: '[M] fresh retina, a translucent milky pinkish grey',
  },
  {
    label: 'Inner nuclear, outer plexiform',
    albedo: [0.78, 0.62, 0.64],
    source: '[M] as the inner retina; its nuclei scatter less, which the scan carries',
  },
  {
    label: 'Outer nuclear, Henle fibres',
    albedo: [0.78, 0.62, 0.64],
    source: '[M] as the inner retina; the macular pigment sits mostly in Henle fibres',
  },
  {
    label: 'Photoreceptor segments',
    albedo: [0.82, 0.7, 0.58],
    source: '[M] bleached segments, a faint warm cast',
  },
  {
    label: 'Retinal pigment epithelium',
    albedo: [0.07, 0.04, 0.025],
    source: '[S] RPE melanin, brown-black in vivo and in section',
  },
  {
    label: 'Choroid',
    albedo: [0.34, 0.07, 0.04],
    source: '[S] blood and melanocytes, deep red-brown; [M] the value',
  },
] as const satisfies readonly EyeRetinaOctBand[];
