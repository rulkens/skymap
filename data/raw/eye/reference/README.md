# Extraocular muscle, optic nerve and orbit references

Fetched 2026-11-28. References for measuring and overlay only; nothing here is copied into the shipped
model, which is why share-alike and non-commercial sources appear. Downloads are untrusted data.
Numbers: `dimensions.md`. Measurements of the BodyParts3D right eye: `muscle-measurements.json`
(made by a Blender script kept outside the repo, in the session scratchpad `muscle-ref/measure.py`).

## bodyparts3d/ : 3D meshes of a real right eye, muscles and nerve
- What: BodyParts3D 4.0 (DBCLS / Life Science Integrated Database Center), one adult male, OBJ, mm.
  `v4.0-latest/` holds the part-of archive (65 MB zip) with part lists and the coordinate sketch;
  `right-eye-obj/` holds the extracted right-eye element files (right = patient's right, x < 0).
- URL: https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/ (`partof_BP3D_4.0_obj_99.zip`,
  `partof_element_parts.txt`, `partof_parts_list_e.txt`, `isa_parts_list_e.txt`, `isa_element_parts.txt`,
  `release_4.0_e.html`, `README_e.html`, `coordinate_system.png`). Optic nerve FJ1364 / FJ1819 and optic
  retina FJ1367 are only in `isa_BP3D_4.0_obj_99.zip` (142 MB, not stored; those three files were pulled
  with HTTP range requests).
- Licence: CC BY-SA 2.1 Japan ("Attribution-Inheritance"). Credit: "BodyParts3D, Copyright 2008 Life
  Science Integrated Database Center licensed by CC Display-Inheritance 2.1 Japan". Terms:
  https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Date fetched: 2026-11-28. Use: measuring and overlay only.
- File ids (right eye): medial rectus FJ1359, lateral rectus FJ1355, superior rectus FJ1374, inferior
  rectus FJ1346, superior oblique FJ1373, inferior oblique FJ1345, levator FJ1357, optic nerve FJ1364
  (FJ1819 = same nerve in the other build), optic retina FJ1367, lens FJ1356, iris FJ1348, lacrimal gland
  FJ1350, vitreous FJ1382. Sclera FJ1368, cornea FJ1340, choroid FJ1336/FJ1337 and lens ligament FJ1371
  contain BOTH eyes: keep the component with x < 0. The left eye is the mirrored file set (FMA ids
  49045 etc. in the part lists; only the right set was extracted).
- Frame: body x < 0 is the patient's right, y < 0 anterior, z superior. For the right eye nasal is body
  +x, so the data is already a right eye; the measurement script maps it to +x nasal, +y superior,
  +z cornea (right-handed).
- Limits: each muscle is one mesh (belly and tendon not split) and ends slightly before the true scleral
  insertion; the nerve is one solid without sheath; the cornea and limbus are larger than a 12 mm eye.
- Not fetched: Z-Anatomy (.blend, CC BY-SA, derived from BodyParts3D; adds nothing for these six
  muscles); MR-Eye atlas Zenodo 20414338 (CC BY 4.0, 35 MB NIfTI, rectus muscles and nerve at 1 mm),
  described in the earlier research note.

## commons-plates/ : anatomical plates (one subfolder per file; `plates_index.json` has the metadata)
Fetched from Wikimedia Commons: file page https://commons.wikimedia.org/wiki/File:<name>, original
file URL per file in `plates_index.json`. Largest versions Commons has; the Gray plates are only
350-700 px wide.
- Gray776.png: orbit from above, muscles, nerves, optic nerve at the apex. Public domain (Gray 1918, H. V. Carter).
- Gray777.png: nerves of the orbit and ciliary ganglion, side view. Public domain.
- Gray888.png, Gray889.png (muscles of the eye, origins at the apex), Gray890.png (right orbit from the
  front, globe removed), Gray880.png (optic nerve head section), Gray773.png (optic nerve and tracts),
  Gray785.png, Gray514.png (ophthalmic artery). Public domain.
- Eyemuscles.png: redraw of Gray 889, public domain (E. Kempeneers).
- Eye_orbit_anterior.jpg (1400 px), Lateral_orbit_nerves.jpg (1915 px): P. J. Lynch, CC BY 2.5.
- Extraocular_muscles.jpg, Trochlear_and_frontal_nerves.jpg: Anatomist90, CC BY-SA 3.0.
- 1412_Extraocular_Muscles.jpg (2252 px): OpenStax College, CC BY 3.0.
- Extraocular_muscle_actions_and_innervation.png: Au.yousef, CC BY-SA 4.0.
- Date fetched 2026-11-28. Use: tracing and overlay in Blender. Not found: a clean plate of the spiral
  of Tillaux or of the annulus of Zinn alone (Gray889 and Gray890 show the apex origins).

## papers/PMC13036573/ : source of the verified dimension numbers
- Mistry et al., Cureus 2026, CC BY 4.0, https://www.ncbi.nlm.nih.gov/pmc/articles/PMC13036573/ ;
  full-text XML from https://www.ebi.ac.uk/europepmc/webservices/rest/PMC13036573/fullTextXML ,
  fetched 2026-11-28. Use: numbers in `dimensions.md`. (PMC11095312, CC BY-NC-ND, was read but not stored.)

## Not obtained
- Gray 1918 text (Bartleby and NCBI Bookshelf block automated clients), so textbook dimensions in
  `dimensions.md` are largely from memory and marked [M].
- Nothing over 200 MB was found; the largest item seen is the BodyParts3D isa archive (142 MB), not stored.
