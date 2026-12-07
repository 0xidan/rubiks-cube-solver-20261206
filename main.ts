// Rubik's Cube solver — entry for make.fun's "Build the best Rubik's Cube
// solver, 6 December 2026" (rubiks-cube-solver-01-run-20261206).
//
// Reads every instance under the input directory (one cube.txt each, a
// 54-letter facelet string), solves it with the two-phase search in
// src/solver.mjs, and writes the move string to the output directory as
// <id>/solution.txt. The search budget is counted in nodes, never in
// time, so the two graded executions write byte-identical answers.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFacelets, moveName } from './src/cube.mjs';
import { initTables } from './src/tables.mjs';
import { solveCube } from './src/solver.mjs';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Search nodes one cube may spend (first solution plus the deepening
// passes). Counted work, not clock time: the same cube always earns the
// same answer, on a fast machine or a slow one.
const NODE_BUDGET = 12_000_000;

initTables();

for (const id of readdirSync(INPUT_DIR).sort()) {
  const text = readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim();
  const cube = fromFacelets(text);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  let moves = solveCube(cube, NODE_BUDGET);
  if (moves === null) moves = solveCube(cube, NODE_BUDGET * 20);
  if (moves === null) throw new Error(`${id}: no solution found`);

  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
