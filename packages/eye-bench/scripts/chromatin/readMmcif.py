"""readMmcif.py: the atom_site table of a wwPDB mmCIF file, first model only, as numpy arrays (Å).
Only alternate location '.' or 'A' is kept, so a doubled side chain is read once."""
import shlex

import numpy as np

COLUMNS = ('group_PDB', 'label_atom_id', 'label_comp_id', 'label_asym_id', 'label_seq_id', 'type_symbol',
           'Cartn_x', 'Cartn_y', 'Cartn_z', 'pdbx_PDB_model_num', 'label_alt_id')


def read_atoms(path):
    names, rows = [], []
    with open(path) as f:
        for line in f:
            if line.startswith('_atom_site.'):
                names.append(line.strip().split('.')[1])
            elif names:
                if line.startswith(('#', 'loop_', '_')):
                    break
                rows.append(line)
    index = {n: i for i, n in enumerate(names)}
    out = {c: [] for c in COLUMNS}
    for line in rows:
        tokens = shlex.split(line)  # quoted atom names such as "C1'" hold a quote of their own
        if tokens[index['pdbx_PDB_model_num']] != '1' or tokens[index['label_alt_id']] not in ('.', 'A'):
            continue
        for c in COLUMNS:
            out[c].append(tokens[index[c]])
    atoms = {c: np.array(v) for c, v in out.items()}
    atoms['xyz'] = np.stack([atoms[c].astype(float) for c in ('Cartn_x', 'Cartn_y', 'Cartn_z')], 1)
    return atoms
