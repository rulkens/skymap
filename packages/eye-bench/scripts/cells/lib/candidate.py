"""A candidate file and the folders a run of it reads and writes. Standard library only, so every
stage (the MitoNet one runs in its own interpreter) can load it."""
import argparse
import json
from pathlib import Path

REPO = Path(__file__).resolve().parents[5]
CELLS_ROOT = REPO / 'data/raw/eye/cells'
ROLES = ('cone', 'bipolar', 'ganglion')


class Run:
    """One candidate under one cells root: `cache` is its own folder, the rest are shared by all."""

    def __init__(self, candidate_path, cells_root=CELLS_ROOT):
        self.candidate_path = Path(candidate_path).resolve()
        self.candidate = json.loads(self.candidate_path.read_text())
        self.name = self.candidate_path.stem
        self.chain = {role: str(self.candidate['chain'][role]) for role in ROLES}
        self.rings = self.candidate['rings']
        self.root = Path(cells_root)
        self.cache = self.root / self.name
        # The dataset's tables and meshes are the same for every candidate, so they are kept once.
        self.tables = self.root / 'hfseg1-tables'
        self.meshes = self.root / 'meshes'
        self.models = self.root / '_models'

    def path(self, relative):
        """A file in this candidate's cache, its folder made."""
        p = self.cache / relative
        p.parent.mkdir(parents=True, exist_ok=True)
        return p

    def done_path(self, stage):
        return self.cache / 'done' / f'{stage}.json'

    def finish(self, stage, numbers):
        """Marks `stage` finished, with the numbers it reports (the driver skips a stage so marked)."""
        self.path(f'done/{stage}.json').write_text(json.dumps(numbers, indent=1, ensure_ascii=False) + '\n')
        print(f'{stage}: done, {self.done_path(stage).relative_to(self.root)}')

    def read_json(self, relative):
        return json.loads((self.cache / relative).read_text())


def stage_args(description):
    """The command line every stage takes: a candidate file and, optionally, another cells root."""
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument('candidate', help='candidates/<name>.json')
    parser.add_argument('--cells-root', default=str(CELLS_ROOT), help='where the caches live (default data/raw/eye/cells)')
    return parser


def run_of(args):
    return Run(args.candidate, args.cells_root)
