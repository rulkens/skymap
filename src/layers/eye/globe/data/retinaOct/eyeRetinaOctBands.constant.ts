import type { EyeRetinaOctBand } from '../../@types/retinaOct/EyeRetinaOctBand';

// Fresh, unstained tissue, not a stain convention: the neural retina is a translucent, milky
// pinkish grey whose whiteness is its backscatter, so its bands share one tint and the scan's own
// reflectance draws them apart (retinaLayers.wesl `bandAlbedoAt`, which owns the dark ends); only
// the pigmented layers keep a colour of their own. [S] a published colour or measurement, [M] a
// modelling choice.
/** EYE_RETINA_OCT_BANDS — the bands between the OCT's six boundaries (`retina-oct.json`
 *  `layers.names`), inner to outer: band k lies between boundary k and k + 1, the last one the
 *  choroid under BM. `albedo` is where the scan is brightest; the macular pigment tints the inner
 *  three near the fovea (retinaLayers.wesl). */
export const EYE_RETINA_OCT_BANDS = [
  {
    label: 'Nerve fibres, ganglion cells, inner plexiform',
    albedo: [0.72, 0.6, 0.61],
    source: '[M] fresh retina, a translucent milky pinkish grey',
  },
  {
    label: 'Inner nuclear, outer plexiform',
    albedo: [0.72, 0.6, 0.61],
    source: '[M] as the inner retina; its nuclei scatter less, which the scan carries',
  },
  {
    label: 'Outer nuclear, Henle fibres',
    albedo: [0.72, 0.6, 0.61],
    source: '[M] as the inner retina; the macular pigment sits mostly in Henle fibres',
  },
  {
    label: 'Photoreceptor segments',
    albedo: [0.74, 0.6, 0.46],
    source: '[M] bleached segments, a faint warm cast',
  },
  {
    label: 'Retinal pigment epithelium',
    albedo: [0.07, 0.04, 0.025],
    source: '[S] RPE melanin, brown-black in vivo and in section',
  },
  {
    label: 'Choroid',
    albedo: [0.4, 0.14, 0.07],
    source: '[S] stroma with melanocytes, red-brown, its lumens blood; [M] the value',
  },
] as const satisfies readonly EyeRetinaOctBand[];
