"""The eye's meridian section as a tissue label raster over (r, z), from the model's own profiles plus
the published layers in tissueAnatomy.py. Eye frame of blender/whole_eye.py: apex at the origin, +z out.

Profiles come from <render>.profiles.json, written by whole_eye.py from the arrays it builds its meshes
from, so the two cannot drift. Two come from the GLB instead: the limbus ring (not in the JSON) and the
ciliary line, whose subdivided mesh rounds the 3-point guess by up to 0.14 mm.
Wall bands are polar about the model's ellipsoid centre CZ, as whole_eye.py builds its inner wall.
Fixed: the outer shell and the retina surface; the sclera behind the ora fills what is left.
"""
import json

import numpy as np
from scipy.ndimage import gaussian_filter1d
from skimage.draw import polygon as fill_polygon

import tissueAnatomy as anat
from eyeGlbSection import meridian_section, read_glb

# id: (key, name). Ids fit 4 bits: the map packs a texel's id and its nearest other id into one byte.
TISSUES = {
    0: ('outside', 'outside the globe'),
    1: ('cornea', 'cornea'),
    2: ('sclera', 'sclera'),
    3: ('choroid', 'choroid'),
    4: ('retina', 'retina'),
    5: ('ciliary', 'ciliary body (shape a guess)'),
    6: ('iris', 'iris (rest pupil)'),
    7: ('lens_cortex', 'lens cortex'),
    8: ('lens_nucleus', 'lens nucleus'),
    9: ('aqueous_front', 'aqueous, anterior chamber'),
    10: ('aqueous_back', 'aqueous, posterior chamber'),
    11: ('zonule', 'zonule (fibres in aqueous)'),
    12: ('vitreous', 'vitreous'),
}
ID = {key: i for i, (key, _) in TISSUES.items()}
ALPHA_STEPS = 4001  # polar boundary tables, ~0.01 mm along the wall
CILIARY_AZIMUTHS = 8  # meridians the ciliary mesh is cut at and averaged over
CILIARY_FRONT_ZONULE = 0.6  # zonule leaves the ciliary line this far from the iris root toward the knee [M]
CILIARY_BACK_ZONULE = 0.15  # and this far from the knee toward the ora [M]
SPUR_ARC = 0.8  # mm behind the angle where the sclera's inner face reaches its own thickness [M]
ORA_BLEND_ARC = 2.5  # mm before the ora over which the anterior sclera meets the gap-filling sclera
SCLERA_SMOOTH_MM = 0.3  # the measured outer band is bin-noisy; the unmeasured inner face is not


def arc_length(points):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def polar(points, cz):
    return np.arctan2(points[:, 0], points[:, 1] - cz), np.hypot(points[:, 0], points[:, 1] - cz)


def polar_function(points, cz, al):
    a, rho = polar(points, cz)
    order = np.argsort(a)
    return np.interp(al, a[order], rho[order])


def load_model(profiles_path, glb_path):
    m = {k: np.array(v) for k, v in json.load(open(profiles_path)).items()}
    # outer is sampled at 721 even polar angles 0..pi about CZ: the middle sample sits at z = CZ.
    m['cz'] = float(m['outer'][len(m['outer']) // 2, 1])
    glb = {mat: (p, t) for _, mat, p, t in read_glb(glb_path)}
    cornea_front = glb['cornea front'][0]
    rim = cornea_front[cornea_front[:, 2] < cornea_front[:, 2].min() + 1e-3]
    m['limbus'] = np.array([np.hypot(rim[:, 0], rim[:, 1]).mean(), rim[:, 2].mean()])
    cut = np.vstack([meridian_section(*glb['ciliary body (guess)'], az).reshape(-1, 2) for az in np.linspace(0, 2 * np.pi, CILIARY_AZIMUTHS, endpoint=False)])
    a_cut, _ = polar(cut, m['cz'])
    a_line = np.linspace(a_cut.min(), a_cut.max(), 300)[::-1]  # ora -> iris root, like the profile
    rho = polar_function(cut, m['cz'], a_line)
    m['ciliary_mesh'] = np.c_[rho * np.sin(a_line), m['cz'] + rho * np.cos(a_line)]
    return m


def on_line(line, point):
    return int(np.argmin(np.hypot(*(line - point).T)))


def wall_layers(m):
    """Boundary radii about CZ as functions of the polar angle, plus the thickness report."""
    cz = m['cz']
    al = np.linspace(0, np.pi, ALPHA_STEPS)
    rho_outer = polar_function(m['outer'], cz, al)
    rho_inner = polar_function(m['inner'], cz, al)
    cos_psi = 1 / np.sqrt(1 + (np.gradient(rho_outer, al) / rho_outer) ** 2)  # radial vs normal thickness
    al_ora = polar(m['retina'][-1:], cz)[0][0]
    al_angle, rho_angle = (v[0] for v in polar(m['cornea_b'][-1:], cz))
    al_limbus = polar(m['limbus'][None], cz)[0][0]
    back = al >= al_ora

    inner_pts = np.c_[rho_inner * np.sin(al), cz + rho_inner * np.cos(al)]
    arc_fovea = arc_length(inner_pts[::-1])[::-1]  # along the retina's inner face from the back pole
    eq_arc = arc_fovea[np.argmax(np.where(back, inner_pts[:, 0], 0))]
    ora_arc = float(np.interp(al_ora, al, arc_fovea))
    t_ret = anat.retina_thickness(arc_fovea, eq_arc, ora_arc)
    t_env = anat.retina_envelope(arc_fovea, eq_arc, ora_arc)
    t_cho = anat.choroid_thickness(arc_fovea, eq_arc, ora_arc)
    gap = (rho_outer - rho_inner) * cos_psi
    t_scl_back = gap - t_env - t_cho
    rho_bruch = rho_inner + t_env / cos_psi

    outer_pts = np.c_[rho_outer * np.sin(al), cz + rho_outer * np.cos(al)]
    arc_limbus = arc_length(outer_pts) - np.interp(al_limbus, al, arc_length(outer_pts))
    s_angle, s_ora = (float(np.interp(a, al, arc_limbus)) for a in (al_angle, al_ora))
    t_front = anat.anterior_sclera_thickness(arc_limbus)
    t_ora = float(np.interp(al_ora, al, t_scl_back))
    t_front = t_front + (t_ora - float(anat.anterior_sclera_thickness(s_ora))) * smoothstep(s_ora - ORA_BLEND_ARC, s_ora, arc_limbus)
    tangent = np.gradient(outer_pts, axis=0)
    inward = np.c_[tangent[:, 1], -tangent[:, 0]] / np.hypot(*tangent.T)[:, None]
    face = (arc_limbus >= s_angle + SPUR_ARC) & (al <= al_ora)
    sigma = SCLERA_SMOOTH_MM / (arc_length(outer_pts)[1])
    offset = gaussian_filter1d(outer_pts + inward * t_front[:, None], sigma, axis=0, mode='nearest')[face]
    rho_front = polar_function(np.vstack([m['cornea_b'][-1], offset]), cz, al)
    rho_limbus_line = polar_function(np.linspace(m['limbus'], m['cornea_b'][-1], 50), cz, al)
    rho_scl_inner = np.where(back, rho_bruch + t_cho / cos_psi, np.where(al < al_angle, rho_limbus_line, rho_front))
    t_scl = np.where(back, t_scl_back, (rho_outer - rho_scl_inner) * cos_psi)
    return dict(
        al=al, rho_outer=rho_outer, rho_inner=rho_inner, rho_ilm=rho_bruch - t_ret / cos_psi, rho_bruch=rho_bruch,
        rho_scl_inner=rho_scl_inner, rho_cil=polar_function(m['ciliary_mesh'], cz, al), al_ora=al_ora,
        al_angle=al_angle, al_limbus=al_limbus, arc_fovea=arc_fovea, arc_limbus=arc_limbus, gap=gap,
        t_ret=t_ret, t_cho=t_cho, t_scl=t_scl, back=back, eq_arc=eq_arc, ora_arc=ora_arc,
    )


def point_at_arc(line, s):
    arc = arc_length(line)
    return np.array([np.interp(s, arc, line[:, 0]), np.interp(s, arc, line[:, 1])])


def front_polygons(m):
    """Closed (r, z) outlines of the front structures, in paint order (later paints over earlier)."""
    lens, iris, cb, guess, cil = m['lens'], m['iris'], m['cornea_b'], m['ciliary'], m['ciliary_mesh']
    eq_i = int(np.argmax(lens[:, 0]))
    eq_z, eq_arc = lens[eq_i, 1], arc_length(lens)[eq_i]
    half = len(iris) // 2
    iris_front, iris_back = iris[:half], iris[half:]  # margin -> root, root -> margin
    margin_r = iris_front[0, 0]
    # Zonule origins on the guessed 3-point line (ora, knee, root), then snapped onto the mesh's line.
    i_a = on_line(cil, guess[2] + CILIARY_FRONT_ZONULE * (guess[1] - guess[2]))
    i_p = on_line(cil, guess[1] + CILIARY_BACK_ZONULE * (guess[0] - guess[1]))
    a_l = point_at_arc(lens, eq_arc - anat.ZONULE_FRONT_ARC)
    p_l = point_at_arc(lens, eq_arc + anat.ZONULE_BACK_ARC)
    front = lens[: eq_i + 1]
    lens_z_at_margin = np.interp(margin_r, front[:, 0], front[:, 1])
    ac = np.vstack([cb, iris_front[::-1], [[margin_r, lens_z_at_margin]], front[front[:, 0] <= margin_r][::-1], [[0, cb[0, 1]]]])
    pc = np.vstack([iris_back, front[(front[:, 0] >= margin_r) & (front[:, 0] <= a_l[0])], [a_l], cil[i_a:]])
    arc = arc_length(lens)
    zonule = np.vstack([a_l, lens[(arc >= eq_arc - anat.ZONULE_FRONT_ARC) & (arc <= eq_arc + anat.ZONULE_BACK_ARC)], p_l, cil[i_p : i_a + 1]])
    sf = (eq_z - lens[0, 1] + anat.LENS_CORTEX_FRONT) / (eq_z - lens[0, 1])
    sb = (lens[-1, 1] - eq_z + anat.LENS_CORTEX_BACK) / (lens[-1, 1] - eq_z)
    nucleus = np.c_[lens[:, 0] * anat.LENS_NUCLEUS_EQUATOR_SCALE, eq_z + (lens[:, 1] - eq_z) * np.where(lens[:, 1] >= eq_z, sf, sb)]
    return [('aqueous_front', ac), ('aqueous_back', pc), ('zonule', zonule), ('lens_cortex', lens), ('lens_nucleus', nucleus)], dict(
        eq_z=eq_z, nucleus=nucleus, margin_r=margin_r
    )


def label_grid(m, layers, r, z):
    """int8 labels at the grid points r (columns) x z (rows); r may run below 0 (the mirror)."""
    rr, zz = np.meshgrid(np.abs(r), z)
    al = np.arctan2(rr, zz - m['cz'])
    rho = np.hypot(rr, zz - m['cz'])
    at = lambda key: np.interp(al, layers['al'], layers[key])
    lab = np.zeros(rr.shape, np.int8)
    inside = rho <= at('rho_outer')
    lab[inside] = ID['vitreous']
    polygons, _ = front_polygons(m)

    def paint(outline, tissue):
        for sign in (1, -1):  # both sides of the axis, so the mirror band is filled too
            rows, cols = fill_polygon((outline[:, 1] - z[0]) / (z[1] - z[0]), (sign * outline[:, 0] - r[0]) / (r[1] - r[0]), lab.shape)
            lab[rows, cols] = ID[tissue]

    for tissue, outline in polygons:
        paint(outline, tissue)
    front_wall = (al >= layers['al_angle']) & (al < layers['al_ora'])
    lab[front_wall & inside & (rho > at('rho_cil'))] = ID['ciliary']
    paint(m['iris'], 'iris')
    back = (al >= layers['al_ora']) & inside
    lab[back & (rho > at('rho_ilm'))] = ID['retina']
    lab[back & (rho > at('rho_bruch'))] = ID['choroid']
    lab[(al >= layers['al_limbus']) & inside & (rho > at('rho_scl_inner'))] = ID['sclera']
    # The front face from the same polar table as `inside`, or the two disagree in slivers at the bin kinks.
    a = layers['al'][layers['al'] < layers['al_limbus']]
    rho = layers['rho_outer'][: len(a)]
    cornea = np.vstack([np.c_[rho * np.sin(a), m['cz'] + rho * np.cos(a)], m['limbus'], m['cornea_b'][::-1]])
    paint(cornea, 'cornea')
    return lab
