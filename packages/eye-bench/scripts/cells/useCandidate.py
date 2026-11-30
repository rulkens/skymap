#!/usr/bin/env python3
"""Publishes a baked candidate: its cell files from <cache>/bake/ into public/data/eye/cells/ (local, never
committed) and its placement numbers into the two committed files the constants import. Switching back
is the same command with the other name; each candidate's bake stays in its cache. In a worktree whose
public/data links to the main checkout, the main checkout's bench changes too.
  python3 -I useCandidate.py <name>      (a file in candidates/, without .json)"""
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent / 'bake'))
from lib.candidate import CELLS_ROOT, REPO  # noqa: E402
from writePlacement import BENCH_OUT, BENCH_PLACEMENT, CHAIN_OUT, CHAIN_PLACEMENT  # noqa: E402

PUBLISHED = REPO / 'public/data/eye/cells'
CELL_FILES = ('ganglion-chain.glb', 'ganglion-chain.json', 'ganglion-neighbours.glb', 'ganglion-neighbours.json')


def use_candidate(name):
    cache = CELLS_ROOT / name
    # The placement mark goes when any stage before it reruns, so a failed rebake leaves nothing to publish.
    sources = ([cache / 'bake' / f for f in CELL_FILES]
               + [cache / CHAIN_OUT, cache / BENCH_OUT, cache / 'done/placement.json'])
    missing = [str(p) for p in sources if not p.exists()]
    if missing:
        raise SystemExit(f'{name} is not fully baked: {missing}')
    PUBLISHED.mkdir(parents=True, exist_ok=True)
    for f in CELL_FILES:
        shutil.copyfile(cache / 'bake' / f, PUBLISHED / f)
    shutil.copyfile(cache / CHAIN_OUT, CHAIN_PLACEMENT)
    shutil.copyfile(cache / BENCH_OUT, BENCH_PLACEMENT)
    print(f'published {name}: {len(CELL_FILES)} cell files, {CHAIN_PLACEMENT.relative_to(REPO)}, {BENCH_PLACEMENT.relative_to(REPO)}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    use_candidate(sys.argv[1])
