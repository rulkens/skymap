# HRF: High-Resolution Fundus image database (healthy set)

- Page: https://www5.cs.fau.de/research/data/fundus-images/ (Pattern Recognition Lab, FAU Erlangen-Nürnberg; images by the Department of Ophthalmology, FAU)
- Licence: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), as the page states ("can be used freely for research purposes", linked to CC BY 4.0). Checked 2026-11-28.
- Citation the page asks for: Budai A., Bock R., Maier A., Hornegger J., Michelson G. "Robust Vessel Segmentation in Fundus Images." International Journal of Biomedical Imaging, vol. 2013, 2013. doi:10.1155/2013/154860.
  Dataset paper: Odstrcilik J., Kolar R., Budai A., Hornegger J., Jan J., Gazarek J., Kubena T., Cernosek P., Svoboda O., Angelopoulou E. "Retinal vessel segmentation by improved matched filtering: evaluation on a new high-resolution fundus image database." IET Image Processing 7(4), 373-383, 2013.
- Camera: Canon CF-60UVi with a Canon EOS-20D, 60° field (Odstrcilik 2013, as quoted by the FAU page and secondary sources; EXIF: Canon EOS 20D). 3504 x 2336 px.

Downloaded 2026-11-28 (User-Agent `fundus-fetch`), from `https://www5.cs.fau.de/fileadmin/research/datasets/fundus-images/<file>`:

| File | Bytes | Unpacked to |
| --- | --- | --- |
| `healthy.zip` | 19,295,899 | `images/NN_h.jpg` (15 healthy eyes) |
| `healthy_manualsegm.zip` | 1,648,939 | `manual/NN_h.tif` (expert vessel masks) |
| `healthy_fovmask.zip` | 419,883 | `mask/NN_h_mask.tif` (field-of-view masks) |
| `optic_disk_centers.xls` | 14,336 | (as is) papilla centre, vessel origin, disc diameter; experts A and B |

Used by `packages/eye-bench/scripts/buildRetinaMap.py`: `03_h` only (a healthy right eye: disc on the
right of the photo, nasal). Its disc row in the xls: A (2703, 1153) d 424 px, B (2698, 1150) d 415 px.

Everything else under `data/raw/` is git-ignored: keep your own copy of the downloads.
