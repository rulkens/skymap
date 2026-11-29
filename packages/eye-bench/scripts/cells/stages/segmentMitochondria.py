#!/usr/bin/env python3
"""Stage `mitoNet`: every mitochondrion in the 20 nm stack by MitoNet v1 (Conrad & Narayan 2023, via
empanada), section by section, linked across sections. Runs in the MitoNet interpreter (torch and
empanada; requirements-mitonet.txt), about 10 minutes on Apple silicon. The weights are fetched once
into _models/ (Zenodo 10.5281/zenodo.6861565, CC BY 4.0); they are never committed.
-> mitochondria/labels20.npz: instance labels over the whole stack, not yet assigned to the cell.
  <mitonet python> -I stages/segmentMitochondria.py candidates/<name>.json [--device mps|cpu|cuda]"""
import hashlib
import os
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lib.candidate import run_of, stage_args  # noqa: E402
from lib.hfseg1 import download  # noqa: E402
from stages.fetchEm import STACK20  # noqa: E402

LABELS20 = 'mitochondria/labels20.npz'
MODEL_URL = 'https://zenodo.org/api/records/6861565/files/MitoNet_v1.pth/content'
MODEL_FILE, MODEL_MD5 = 'MitoNet_v1.pth', 'b56fce28d877a3c35b7ca970cec73bc9'
# The model's training normalisation (empanada's MitoNet_v1 config).
MEAN, STD = 0.57571, 0.12765
# empanada's defaults for MitoNet's 3D engine: a 3-section median of the semantic map, instances linked
# from section to section at IoU >= 0.25, objects in fewer than 3 sections dropped.
MEDIAN_SECTIONS, LINK_IOU, MIN_SECTIONS = 3, 0.25, 3
LABEL_DIVISOR = 1000


def model_path(run):
    path = run.models / MODEL_FILE
    if not path.exists():
        print(f'fetching {MODEL_FILE} (221 MB)')
        download(MODEL_URL, path)
    if hashlib.md5(path.read_bytes()).hexdigest() != MODEL_MD5:
        raise SystemExit(f'{path}: checksum differs from the Zenodo record')
    return path


def section_labels(em, model, device):
    """Per section (x, y) instance ids, each section numbered on its own."""
    # empanada's instance merge calls torch.mode, which MPS lacks: that one op falls back to the CPU.
    os.environ.setdefault('PYTORCH_ENABLE_MPS_FALLBACK', '1')
    import torch
    from empanada.inference.engines import PanopticDeepLabEngine3d
    from empanada.inference.postprocess import factor_pad
    net = torch.jit.load(str(model), map_location=device)
    engine = PanopticDeepLabEngine3d(net, thing_list=[1], label_divisor=LABEL_DIVISOR, stuff_area=64, void_label=0,
                                     nms_threshold=0.1, nms_kernel=7, confidence_thr=0.5,
                                     median_kernel_size=MEDIAN_SECTIONS)
    nz = em.shape[2]
    sections, started = [], time.time()
    for z in range(nz):
        image = em[:, :, z].T  # the model reads (y, x)
        x = (torch.from_numpy(image.astype(np.float32) / 255.0)[None, None] - MEAN) / STD
        h, w = x.shape[2:]
        out = engine(factor_pad(x, 16))
        # The engine answers a section late (its median window); end() returns the last ones.
        if out is not None:
            sections.append(out.squeeze().cpu().numpy()[:h, :w].T.astype(np.int64) % LABEL_DIVISOR)
        if z % 40 == 0:
            print(f'section {z}/{nz}, {time.time() - started:.0f} s', flush=True)
    for out in engine.end():
        sections.append(out.squeeze().cpu().numpy()[:h, :w].T.astype(np.int64) % LABEL_DIVISOR)
    assert len(sections) == nz, (len(sections), nz)
    return sections, time.time() - started


def linked(sections):
    """One id per mitochondrion: section instances joined by union-find where they overlap enough."""
    nz = len(sections)
    offset = np.zeros(nz + 1, np.int64)
    for z in range(nz):
        offset[z + 1] = offset[z] + int(sections[z].max())
    parent = np.arange(offset[-1] + 1)

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for z in range(nz - 1):
        a, b = sections[z], sections[z + 1]
        both = (a > 0) & (b > 0)
        if not both.any():
            continue
        pairs, overlap = np.unique(a[both] * LABEL_DIVISOR + b[both], return_counts=True)
        area_a = np.bincount(a.ravel(), minlength=LABEL_DIVISOR)
        area_b = np.bincount(b.ravel(), minlength=LABEL_DIVISOR)
        for pair, c in zip(pairs, overlap):
            la, lb = pair // LABEL_DIVISOR, pair % LABEL_DIVISOR
            if c / (area_a[la] + area_b[lb] - c) >= LINK_IOU:
                ra, rb = find(offset[z] + la), find(offset[z + 1] + lb)
                if ra != rb:
                    parent[rb] = ra
    span = {}
    for z in range(nz):
        for label in np.unique(sections[z]):
            if label:
                span.setdefault(find(offset[z] + label), set()).add(z)
    keep = {root: i + 1 for i, root in enumerate([r for r, zs in span.items() if len(zs) >= MIN_SECTIONS])}
    labels = np.zeros((*sections[0].shape, nz), np.uint16)
    for z in range(nz):
        lut = np.zeros(int(sections[z].max()) + 1, np.uint16)
        for label in np.unique(sections[z]):
            if label:
                lut[label] = keep.get(find(offset[z] + label), 0)
        labels[:, :, z] = lut[sections[z]]
    return labels, len(span), len(keep)


def segment_mitochondria(run, device):
    em = np.load(run.cache / STACK20)['em']
    sections, seconds = section_labels(em, model_path(run), device)
    labels, objects, kept = linked(sections)
    np.savez_compressed(run.path(LABELS20), labels=labels)
    run.finish('mitoNet', dict(device=device, seconds=round(seconds), linkedObjects=objects, keptObjects=kept))


if __name__ == '__main__':
    parser = stage_args(__doc__.splitlines()[0])
    parser.add_argument('--device', default='mps', help='torch device (mps on Apple silicon, cpu, cuda)')
    args = parser.parse_args()
    segment_mitochondria(run_of(args), args.device)
