"""Real cone -> midget bipolar -> midget ganglion chains from the synapse graph. A chain is real when its
partners are mutually strongest: the bipolar's strongest LM-cone input is the cone and the cone's
strongest bipolar of that type is the bipolar; the bipolar's strongest output of the matching midget
type is the ganglion cell and the ganglion cell's strongest bipolar input of that type is the bipolar."""
import numpy as np
import pandas as pd

from lib.hfseg1 import TABLE_UNIT_UM

MATCHING_GANGLION = {'FMB': 'Outer-OFF Midget', 'IMB': 'Inner-ON Midget'}
# Fewer synapses than this and the link is not a chain's: a midget pair makes 15-50 here, a passing
# contact a handful.
MIN_CONE_TO_BIPOLAR, MIN_BIPOLAR_TO_GANGLION = 10, 15


def all_chains(cells, edges):
    """Every bipolar's chain (its strongest cone and its strongest matching ganglion cell), with the
    synapse counts, the runner-up counts, `mutual`, the somata (µm) and the chain centre `mx, mz`
    (mean of the three somata in the retinal plane)."""
    kind = cells['cell_type']
    edges = edges[edges.src.isin(cells.index) & edges.dst.isin(cells.index)].copy()
    edges['st'] = kind.reindex(edges.src).values
    edges['dt'] = kind.reindex(edges.dst).values
    cone_bip = edges[(edges.st == 'LM cone') & edges.dt.isin(list(MATCHING_GANGLION))]
    bip_gang = edges[edges.st.isin(list(MATCHING_GANGLION)) & (edges.dt == edges.st.map(MATCHING_GANGLION))]
    um = cells[['x', 'y', 'z']].to_numpy(float) * TABLE_UNIT_UM
    pos = pd.DataFrame(um, index=cells.index, columns=['x', 'y', 'z'])
    rows = []
    for b in cells.index[kind.isin(list(MATCHING_GANGLION))]:
        inputs = cone_bip[cone_bip.dst == b].sort_values('count', ascending=False, kind='stable')
        outputs = bip_gang[bip_gang.src == b].sort_values('count', ascending=False, kind='stable')
        if not len(inputs) or not len(outputs):
            continue
        cone, gang = int(inputs.iloc[0].src), int(outputs.iloc[0].dst)
        cone_best = cone_bip[(cone_bip.src == cone) & (cone_bip.dt == kind[b])].sort_values('count', ascending=False, kind='stable')
        gang_best = bip_gang[bip_gang.dst == gang].sort_values('count', ascending=False, kind='stable')
        row = dict(cone=cone, bip=int(b), gang=gang, btype=kind[b], gtype=kind[gang],
                   c2b=int(inputs.iloc[0]['count']), b2g=int(outputs.iloc[0]['count']),
                   c2b_next=int(inputs.iloc[1]['count']) if len(inputs) > 1 else 0,
                   b2g_next=int(outputs.iloc[1]['count']) if len(outputs) > 1 else 0,
                   mutual=int(cone_best.iloc[0].dst) == b and int(gang_best.iloc[0].src) == b)
        for prefix, sid in (('c', cone), ('b', b), ('g', gang)):
            row.update({f'{prefix}{axis}': pos.at[sid, axis] for axis in 'xyz'})
        rows.append(row)
    chains = pd.DataFrame(rows)
    chains['mx'] = (chains.cx + chains.bx + chains.gx) / 3
    chains['mz'] = (chains.cz + chains.bz + chains.gz) / 3
    return chains


def real_chains(chains):
    return chains[chains.mutual & (chains.c2b >= MIN_CONE_TO_BIPOLAR) & (chains.b2g >= MIN_BIPOLAR_TO_GANGLION)]


def offsets(chains, centre):
    """`chains` with each one's offset from the `centre` chain row in the retinal plane: dx, dz,
    distance (µm) and angle (degrees, atan2(dz, dx), 0 = +x away from the pit, 90 = +z)."""
    out = chains.copy()
    out['dx'], out['dz'] = out.mx - centre.mx, out.mz - centre.mz
    out['dist'] = np.hypot(out.dx, out.dz)
    out['ang'] = np.degrees(np.arctan2(out.dz, out.dx)) % 360
    return out
