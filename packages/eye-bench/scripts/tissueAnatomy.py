"""Published tissue thicknesses the eye model does not carry, for the tissue map (buildTissueMap.py).

Every table is mm, normal to the wall. Tags as in blender/whole_eye.py: V read in the source,
S secondary, M memory, O measured on OCTA-500 subject 10334 (another eye, not the model's).
The sclera is not taken from here behind the ora: it fills the gap the model leaves (tissueRegions.py).
"""
import numpy as np
from scipy.interpolate import PchipInterpolator

# Retina, ILM to Bruch's membrane, by arc from the fovea along the wall (the map puts the fovea on the axis).
RETINA_MACULA = [(0.0, 0.217), (0.4, 0.255), (0.8, 0.312), (1.1, 0.327), (1.6, 0.312), (2.25, 0.290), (3.0, 0.272)]  # O to 1.5 mm; ETDRS outer ring [S]
RETINA_PERIPHERY = [(4.5, 0.250), (7.0, 0.225)]  # near the disc's eccentricity, Hogan 1971 [M]
RETINA_EQUATOR = 0.18  # Hogan 1971 [M]
# The same without the foveal pit: Bruch's membrane sits this far behind the model's retina surface, so the
# pit (and the parafoveal rim) show on the vitreous side, where they are, not as a bump in the choroid.
RETINA_ENVELOPE_MACULA = [(0.0, 0.300), (1.6, 0.312), (2.25, 0.290), (3.0, 0.272)]
RETINA_ORA = 0.10  # Hogan 1971 [M]

# Choroid, Bruch's membrane to the suprachoroid, by arc from the fovea; nasal and temporal averaged.
CHOROID_MACULA = [(0.0, 0.28), (1.5, 0.26), (3.0, 0.20), (6.0, 0.17)]  # Margolis & Spaide 2009, EDI-OCT [S]
CHOROID_EQUATOR = 0.15  # Hogan 1971 [M]
CHOROID_ORA = 0.10  # Hogan 1971 [M]

# Sclera in front of the ora, by arc behind the outer limbus; joins the gap-filling sclera at the ora.
SCLERA_ANTERIOR = [(0.0, 0.55), (1.5, 0.50), (5.0, 0.38)]  # limbus 0.50 Vurgese 2012 [V] / 0.59 Norman 2010 [V]; thin behind the recti, Hogan [M]
SCLERA_PUBLISHED = [(0, 0.94), (45, 0.65), (90, 0.42), (110, 0.43), (150, 0.50)]  # Vurgese 2012 [V], deg from the back pole, for the report only

# Lens: cortex thickness in front of and behind the nucleus, young adult (Dubbelman 2003, Scheimpflug [M]).
LENS_CORTEX_FRONT = 0.70
LENS_CORTEX_BACK = 0.40
LENS_NUCLEUS_EQUATOR_SCALE = 0.72  # nucleus diameter / lens diameter [M]

# Zonule: where the fibre sheets meet the capsule, as arc from the lens equator (Bron et al., Wolff's Anatomy [M]).
ZONULE_FRONT_ARC = 1.5
ZONULE_BACK_ARC = 1.2

# Layers inside a tissue, as depth fractions for later shaders (not separate tissues: below one texel).
CORNEA_LAYERS_UM = {'epithelium': 53, 'Bowman layer': 12, 'stroma': 470, 'Descemet membrane': 10, 'endothelium': 5}  # Reinstein 2008 [S]; Hogan [M]
LENS_CAPSULE_UM = {'front': 14, 'equator': 7, 'back': 4}  # Barraquer 2006 [M]


def retina_thickness(arc, equator_arc, ora_arc):
    table = RETINA_MACULA + RETINA_PERIPHERY + [(equator_arc, RETINA_EQUATOR), (ora_arc, RETINA_ORA)]
    return _pchip(table, arc)


def retina_envelope(arc, equator_arc, ora_arc):
    table = RETINA_ENVELOPE_MACULA + RETINA_PERIPHERY + [(equator_arc, RETINA_EQUATOR), (ora_arc, RETINA_ORA)]
    return _pchip(table, arc)


def choroid_thickness(arc, equator_arc, ora_arc):
    return _pchip(CHOROID_MACULA + [(equator_arc, CHOROID_EQUATOR), (ora_arc, CHOROID_ORA)], arc)


def anterior_sclera_thickness(arc_from_limbus):
    return np.interp(arc_from_limbus, *zip(*SCLERA_ANTERIOR))


def _pchip(table, x):
    xs, ys = map(np.asarray, zip(*table))
    # Mirrored through the fovea, so the profile is flat there: the map is mirrored too, a slope would be a cusp.
    xs, ys = np.r_[-xs[:0:-1], xs], np.r_[ys[:0:-1], ys]
    return PchipInterpolator(xs, ys, extrapolate=False)(np.clip(x, 0, xs[-1]))
