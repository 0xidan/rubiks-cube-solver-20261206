# Deepening Two-Phase — a Rubik's Cube solver

[![bounty](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/0xidan/rubiks-cube-solver-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/0xidan/rubiks-cube-solver-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

Entry for make.fun's **Build the best Rubik's Cube solver, 6 December 2026**
([rubiks-cube-solver-01-run-20261206](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)).

One program answers all 10 instances of a set: it reads each `cube.txt`
(a 54-letter facelet string) and writes a solving move string in the
half-turn metric, as short as the search can make it.

## How it works

A two-phase search in the style of Kociemba's algorithm, implemented from
scratch for this entry:

- **Phase 1** drives the cube into the subgroup G1 — edges oriented,
  corners oriented, the four middle-layer edges in the middle layer —
  searching the twist (2187), flip (2048) and slice (495) coordinates
  with IDA* over two breadth-first pruning tables.
- **Phase 2** finishes inside G1 with the ten G1 moves, searching the
  corner-permutation (40320), U/D-edge-permutation (40320) and
  slice-permutation (24) coordinates, again IDA* over pruning tables.
- **Deepening:** after a first solution, the solver re-searches with a
  total-length target one move below the best solution so far, pass
  after pass, and keeps the shortest solution found.

Every move table is built at startup from representative cubes on the
cubie model; nothing is shipped as a precomputed blob. All search limits
are counted in nodes, never in time, so the program is deterministic:
two executions on the same set write byte-identical answers.

## Layout

- `main.ts` — the driver: reads instances, writes `solution.txt` files.
- `src/cube.mjs` — the cubie model, facelet parsing and rendering.
- `src/tables.mjs` — coordinates, move tables and pruning tables.
- `src/solver.mjs` — the two-phase IDA* search and the deepening loop.

## Run it

```
MAKEFUN_INPUT_DIR=<dir with i001..i010/cube.txt> MAKEFUN_OUTPUT_DIR=<out> node main.ts
```

Node 22, no dependencies.
