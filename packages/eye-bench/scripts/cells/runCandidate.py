#!/usr/bin/env python3
"""Runs a candidate through the cell pipeline, stage by stage, skipping every stage already marked
done in its cache (<cells root>/<candidate>/done/<stage>.json). Each stage runs in its own process (a
stage holds several GB of EM; the MitoNet stage needs its own interpreter).
  python3 -I runCandidate.py candidates/<name>.json [--only a,b] [--from stage] [--redo] [--publish]
      [--mitonet-python <path>] [--device mps]"""
import argparse
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib.candidate import CELLS_ROOT, Run  # noqa: E402

HERE = Path(__file__).resolve().parent
# In order: name, script, interpreter ('main': requirements.txt, 'mitonet': requirements-mitonet.txt),
# the stages whose outputs it reads (running a stage clears the done mark of everything downstream).
STAGES = [
    ('cells', 'stages/fetchCells.py', 'main', ()),
    ('rings', 'stages/pickRings.py', 'main', ()),
    ('em', 'stages/fetchEm.py', 'main', ('cells',)),
    ('nucleus', 'stages/deriveNucleus.py', 'main', ('em',)),
    ('mitoNet', 'stages/segmentMitochondria.py', 'mitonet', ('em',)),
    ('mitochondria', 'stages/deriveMitochondria.py', 'main', ('em', 'nucleus', 'mitoNet')),
    ('denseBodies', 'stages/deriveDenseBodies.py', 'main', ('em', 'nucleus', 'mitochondria')),
    ('surfaces', 'bake/surfaceCells.py', 'main', ('cells', 'nucleus', 'mitochondria', 'denseBodies')),
    ('chain', 'bake/bakeGanglionChain.py', 'main', ('cells', 'surfaces')),
    ('neighbours', 'bake/bakeChainNeighbours.py', 'main', ('rings', 'chain')),
    ('pivot', 'bake/searchGanglionPivot.py', 'main', ('chain',)),
    ('placement', 'bake/writePlacement.py', 'main', ('chain', 'neighbours', 'pivot')),
]
NAMES = [stage[0] for stage in STAGES]


def downstream(name):
    """Every stage that reads `name`'s outputs, directly or through another."""
    found = set()
    for later, _, _, needs in STAGES:
        if name in needs or found & set(needs):
            found.add(later)
    return found


def chosen(args):
    if args.only:
        names = args.only.split(',')
    elif args.start:
        names = NAMES[NAMES.index(args.start):]
    else:
        names = NAMES
    unknown = set(names) - set(NAMES)
    if unknown:
        raise SystemExit(f'unknown stage(s) {sorted(unknown)}; stages: {", ".join(NAMES)}')
    return [s for s in STAGES if s[0] in names]


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('candidate')
    parser.add_argument('--cells-root', default=str(CELLS_ROOT))
    parser.add_argument('--only', help='comma-separated stages to run, in pipeline order')
    parser.add_argument('--from', dest='start', help='run this stage and every later one')
    parser.add_argument('--redo', action='store_true', help='run the chosen stages even when marked done')
    parser.add_argument('--python', default=sys.executable, help='interpreter for the main stages')
    parser.add_argument('--mitonet-python', default=str(CELLS_ROOT / '_venv-mitonet/bin/python'))
    parser.add_argument('--device', default='mps', help='torch device for MitoNet')
    parser.add_argument('--publish', action='store_true', help='then publish it (useCandidate.py): cell files and placements')
    args = parser.parse_args()
    run = Run(args.candidate, args.cells_root)
    interpreter = {'main': args.python, 'mitonet': args.mitonet_python}
    for name, script, kind, _ in chosen(args):
        if run.done_path(name).exists() and not args.redo:
            print(f'{name}: done before, skipped')
            continue
        for later in downstream(name):
            run.done_path(later).unlink(missing_ok=True)
        command = [interpreter[kind], '-I', '-u', str(HERE / script), str(run.candidate_path), '--cells-root', str(run.root)]
        if name == 'mitoNet':
            command += ['--device', args.device]
        print(f'{name}: running {script}', flush=True)
        started = time.time()
        subprocess.run(command, check=True)
        print(f'{name}: {time.time() - started:.0f} s', flush=True)
    if args.publish:
        subprocess.run([args.python, '-I', str(HERE / 'useCandidate.py'), run.name], check=True)


if __name__ == '__main__':
    main()
