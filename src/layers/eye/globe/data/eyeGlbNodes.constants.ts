/** Node and material names in the whole-eye GLB (`whole_eye.py`). The outer shell is one node whose
 * primitives are split by material: the cornea, the sclera, and the optic nerve grafted onto it.
 * The iris node's first primitive is its front, its second the pigmented back. */
export const EYE_GLB_NODES = {
  shell: 'outer shell',
  iris: 'iris',
  lens: 'lens',
  retina: 'retina',
  ciliary: 'ciliary body (guess)',
  muscles: [
    'medial rectus',
    'lateral rectus',
    'superior rectus',
    'inferior rectus',
    'superior oblique',
    'inferior oblique',
  ],
  trochlea: 'trochlea',
  annulus: 'annulus of Zinn',
} as const;

export const EYE_SHELL_MATERIALS = {
  cornea: 'cornea front',
  sclera: 'sclera outer',
  nerveSheath: 'optic nerve sheath',
  nerveCut: 'optic nerve',
} as const;

/** A muscle node's contractile primitive; its tendon, the trochlea and the annulus are pale. */
export const EYE_MUSCLE_BELLY_MATERIAL = 'extraocular muscle';

/** The iris node's pigmented back primitive; its front is material `iris`. */
export const EYE_IRIS_BACK_MATERIAL = 'iris back';
