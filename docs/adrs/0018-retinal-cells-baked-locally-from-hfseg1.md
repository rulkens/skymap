# ADR 0018 — Retinal Cells Are Real HFseg1 Cells, Baked Locally by a Staged Pipeline per Candidate

- **Status:** Accepted
- **Date:** 2026-11-30
- **Decision-makers:** Alexander Rulkens (with Claude)
- **Supersedes:** —
- **Superseded by:** —
- **Related:** [`packages/eye-bench/scripts/cells/README.md`](../../packages/eye-bench/scripts/cells/README.md) ·
  [`packages/eye-bench/README.md`](../../packages/eye-bench/README.md) ("Cell drawing", "Cells in the eye",
  "Chromatin in the nucleus") · backlog item [eye bench site arm merge](../backlog/2026-11-29-eye-bench-site-arm-merge.md)

## Context

The eye bench zooms from the whole eye into the fovea, down to one retinal cell chain (cone → midget
bipolar cell → midget ganglion cell), its neighbour chains, and the chromatin in the ganglion cell's
nucleus. The drawing lives in `src/layers/retinalCells/` (`chain`, `tone`, `neighbours`, `chromatin`).

The cells come from HFseg1, an electron-microscope volume of a human fovea (NeuroMaps). Its tables,
meshes and image are read anonymously, but it states no data licence. The first chain,
`offMidget-273476825`, was baked by hand-run scripts, and its placement numbers were copied into
constants by hand. Two stages each guessed where the cell body ends, and both guessed wrong on
candidate A (`onMidget-276137631`, now the default).

## Decision

**Retinal cells are real cells from HFseg1, baked on the owner's machine by a staged pipeline with
one cache per candidate. Nothing derived from HFseg1 leaves that machine.**

1. **A staged pipeline, one cache per candidate.** A candidate file (three cell ids and the ring
   sizes) runs through twelve stages (`runCandidate.py`); each stage marks itself done in
   `data/raw/eye/cells/<candidate>/done/`, so a rerun skips finished work. `useCandidate.py` copies a
   baked candidate into `public/data/eye/cells/` and writes its placement numbers into two committed
   JSON files (`chainPlacement.json`, `benchPlacement.json`) that the constants import.
   _Turned down:_ hand-run scripts into shared folders with numbers copied by hand. Parity tests now
   compare the JSON with the sidecars, and switching candidates is one command. Why real cells
   rather than modelled ones: reason not recorded (only the cone parts missing from the data are
   modelled, from published sizes).
2. **The cell body is measured once.** The `cells` stage measures it (`lib/cellBody.py`, a 5 µm ball
   swept through the lod-0 mesh). The EM box and the bake's body/process split both read that record.
   _Turned down:_ each stage guessing alone. A fixed 20 µm cube cut 5.8 µm off candidate A's body,
   and a fixed 12 µm sphere cut its body in the split.
3. **A bake refuses a chain whose synapses do not reach.** A site touches when each point lies
   inside its cell as baked or within 1 µm of it. A link may miss at most max(2, a tenth) of its
   sites (`bakeGanglionChain.py`, owner 2026-11-30); past that the bake writes nothing.
   _Turned down:_ no gate, because a cell that loses the branch its synapses sit on misses the whole
   link and would still look fine. Also turned down: a gate that allows no misses, because voxel
   re-surfacing and decimation leave a few sites just out of reach.
4. **HFseg1 data stays local.** Git holds the code, the READMEs, the candidate files and the
   placement numbers. Meshes, tables, the image, the baked GLBs and their sidecars stay out of every
   manifest, sync and upload (`data/raw/eye/cells/` and `public/data/eye/cells/` are git-ignored).
   _Turned down:_ hosting the files like other app data (data manifest, R2), because HFseg1 states
   no licence. The chromatin cube holds no HFseg1 data and could be hosted, but it stays local for
   now; reason not recorded.
5. **Chromatin has two levels of detail.** Under 300 nm (`CHROMATIN_MESH_FAR_NM`) a nucleosome and
   its incoming linker DNA draw as one connected mesh. From 300 nm to 1 µm a nucleosome is a painted
   ellipsoid and its linker a flat 2 nm ribbon. _Turned down:_ the connected mesh out to 1 µm, which
   cost 2.4–3.8 ms of GPU time against a 0.5–1 ms budget (a bench measurement, not recorded in the
   code). Parked; a compute pre-pass is the known way in.

Not decided here: how the cells enter the app (see below).

## Consequences

### Positive

- A new chain is a candidate file and one run (~75 min cold); switching back is `useCandidate.py`.
- No placement number is typed by hand, and a stale one fails a parity test.
- A bake that would show a chain whose synapses do not meet fails before it writes.

### Negative

- A checkout without the local bake shows "Cell data not present"; nobody else can see the cells.
- The cache is large: 3.9 GB of data with two candidates baked, against a 6 GB limit (owner,
  2026-11-30), so each new candidate needs a size check first.
- From 300 nm to 1 µm the linker DNA is a flat ribbon, not a tube.

### Neutral / forward-looking

- **Open:** `retinalCells` is not registered in the app's compositions. Only the bench draws it.
- If HFseg1 publishes a licence, rule 4 can be revisited in a new ADR.

## References

- HFseg1: Y. J. Kim et al., HFseg1 (20250805), Human Foveal Retina, NeuroMaps.
- Pipeline and stage table: `packages/eye-bench/scripts/cells/README.md`.
