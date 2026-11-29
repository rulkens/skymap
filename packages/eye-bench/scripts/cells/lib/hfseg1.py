"""HFseg1 (Kim et al., 20250805, human foveal retina, NeuroMaps): where its layers live and what units
they use. Anonymous public reads only. No data licence is stated, so everything read through here and
everything made from it stays local: never committed, synced or uploaded.
Axes are the volume's own throughout: depth is +y (toward the vitreous), the retinal plane is x-z,
the foveal pit lies toward -x."""
import urllib.request
from pathlib import Path

import numpy as np

SEGMENTATION = 'precomputed://gs://dacey-human-retina-001-segmentation/seg-export-250805'
IMAGE = 'precomputed://gs://dacey-human-retina-001-alignment/img/v1'
NEUROMAPS = 'https://neuromaps.s3.eu-central-003.backblazeb2.com/datasets/human_fovea_hfseg1/alignment/0'
TABLES = {
    'cells.parquet': f'{NEUROMAPS}/cells/20250805/annotations/cells.parquet',
    'edges.parquet': f'{NEUROMAPS}/connectomes/cell_synapse_graph_edges_20250805_20250805.parquet',
}
# Older downloads named the edges table after its source file; it is the same bytes.
TABLE_ALIASES = {'edges.parquet': 'cell_synapse_graph_edges_20250805_20250805.parquet'}
SYNAPSES = f'{NEUROMAPS}/synapses/20250805/annotations/precomputed'
# The cell table's soma points and the synapse points: x, y in 10 nm, z in 50 nm sections.
TABLE_UNIT_UM = np.array([0.01, 0.01, 0.05])
SECTION_UM = 0.05
# Segmentation mip 0 / image mip 1 share this voxel; segmentation mip 1 / image mip 2 are twice it in x, y.
VOXEL_20_UM = np.array([0.02, 0.02, SECTION_UM])
VOXEL_40_UM = np.array([0.04, 0.04, SECTION_UM])
MIP_20 = {'segmentation': 0, 'image': 1}
MIP_40 = {'segmentation': 1, 'image': 2}
# Mesh vertices come in nm and are stored in µm.
MESH_UNIT_UM = 0.001
# The public endpoints reject a request without one; it names nothing but the job.
USER_AGENT = 'cell-pipeline-fetch'


def volume(layer, mip):
    """A CloudVolume on `layer` ('segmentation' or 'image') at `mip`, read anonymously over https.
    Missing chunks (outside the imaged block) read as zeros."""
    from cloudvolume import CloudVolume
    url = SEGMENTATION if layer == 'segmentation' else IMAGE
    return CloudVolume(url, use_https=True, cache=False, progress=False, mip=mip, fill_missing=True)


def download(url, path):
    """`url` saved to `path` (written beside it first, so a broken transfer leaves nothing)."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(path.suffix + '.part')
    request = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(request) as response, open(part, 'wb') as out:
        while chunk := response.read(1 << 20):
            out.write(chunk)
    part.rename(path)
    return path.stat().st_size


def table_path(tables_dir, name):
    """A table's file in `tables_dir`, fetched if it is not there (under its own or its older name)."""
    for candidate in (name, TABLE_ALIASES.get(name)):
        if candidate and (Path(tables_dir) / candidate).exists():
            return Path(tables_dir) / candidate
    size = download(TABLES[name], Path(tables_dir) / name)
    print(f'fetched {name}: {size / 1e6:.1f} MB')
    return Path(tables_dir) / name


def load_tables(tables_dir):
    """(cells indexed by int segment id, one row per cell; edges src, dst, count)."""
    import pandas as pd
    cells = pd.read_parquet(table_path(tables_dir, 'cells.parquet'))
    cells['sid'] = cells.segment_id.astype('int64')
    cells = cells.drop_duplicates('sid').set_index('sid')
    edges = pd.read_parquet(table_path(tables_dir, 'edges.parquet'))
    return cells, edges


def soma_um(cells, sid):
    """A cell's table soma point, µm."""
    row = cells.loc[int(sid)]
    return np.array([row.x, row.y, row.z], float) * TABLE_UNIT_UM
