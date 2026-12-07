// The two-phase search (Kociemba's method), written for this entry.
//
// Phase 1 searches the twist/flip/slice coordinates until the cube lies in
// the subgroup G1 (edges oriented, corners oriented, slice edges home).
// Phase 2 finishes inside G1 with the ten G1 moves, searching the corner,
// U/D-edge and slice permutation coordinates. Both phases are IDA* over
// their pruning tables.
//
// The solver first takes any solution the two phases offer, then deepens:
// it re-searches with a total-length target one move below the best so
// far, again and again, keeping the shortest solution found. All limits
// are counted in search nodes, never in time, so two runs of the program
// on the same set write byte-identical answers.

import { applyMove } from './cube.mjs';
import {
  PHASE2_MOVES, SLICE_N, SLICE_PERM_N,
  cornerPermOf, flipOf, initTables, sliceOf, slicePermOf, twistOf, udEdgePermOf,
} from './tables.mjs';

// Consecutive moves on the same face merge, and opposite faces commute, so
// a search only ever needs one of each such pair in a row: skip a move whose
// face repeats the previous face, or whose face is the opposite of the
// previous one and comes earlier in the face order.
function moveAllowed(face, prevFace) {
  if (face === prevFace) return false;
  if (prevFace >= 0 && face === (prevFace ^ 3) && face < prevFace) return false;
  return true;
}

function dfsPhase2(T, cp, ep, sp, depth, prevFace, path, state) {
  if (state.aborted) return false;
  if (++state.nodes > state.budget) {
    state.aborted = true;
    return false;
  }
  if (depth === 0) return cp === 0 && ep === 0 && sp === 0;
  const h = Math.max(
    T.pruneCornerSlice[cp * SLICE_PERM_N + sp],
    T.pruneEdgeSlice[ep * SLICE_PERM_N + sp],
  );
  if (h > depth) return false;
  for (let k = 0; k < 10; k++) {
    const move = PHASE2_MOVES[k];
    const face = (move / 3) | 0;
    if (!moveAllowed(face, prevFace)) continue;
    path.push(move);
    const found = dfsPhase2(
      T,
      T.cornerPermMove[cp * 10 + k],
      T.udEdgePermMove[ep * 10 + k],
      T.slicePermMove[sp * 10 + k],
      depth - 1, face, path, state,
    );
    if (found) return true;
    path.pop();
    if (state.aborted) return false;
  }
  return false;
}

/** Solve a cube known to be in G1 (given by its phase-2 coordinates) in at most maxDepth moves. */
function solvePhase2(T, cp, ep, sp, maxDepth, state) {
  const path = [];
  let bound = Math.max(
    T.pruneCornerSlice[cp * SLICE_PERM_N + sp],
    T.pruneEdgeSlice[ep * SLICE_PERM_N + sp],
  );
  while (bound <= maxDepth) {
    if (dfsPhase2(T, cp, ep, sp, bound, -1, path, state)) return path.slice();
    if (state.aborted) return null;
    bound++;
  }
  return null;
}

// Depth-first walk over phase-1 prefixes of at most `limit` moves. Whenever
// the walk reaches a G1 cube it calls onG1(path) with the move prefix; the
// callback returns true to stop the whole search (a solution was taken).
function dfsPhase1(T, tw, fl, sl, used, prevFace, limit, path, state, onG1) {
  if (state.aborted) return false;
  if (++state.nodes > state.budget) {
    state.aborted = true;
    return false;
  }
  const h = Math.max(
    T.pruneTwistSlice[tw * SLICE_N + sl],
    T.pruneFlipSlice[fl * SLICE_N + sl],
  );
  if (used + h > limit) return false;
  if (h === 0 && onG1(path)) return true;
  if (used === limit) return false;
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (!moveAllowed(face, prevFace)) continue;
    path.push(m);
    const found = dfsPhase1(
      T,
      T.twistMove[tw * 18 + m],
      T.flipMove[fl * 18 + m],
      T.sliceMove[sl * 18 + m],
      used + 1, face, limit, path, state, onG1,
    );
    if (found) return true;
    path.pop();
    if (state.aborted) return false;
  }
  return false;
}

/**
 * Solve one cubie cube. nodeBudget caps the total search nodes spent on
 * this cube (counted across both stages), which keeps the run
 * deterministic and inside the wall on any machine.
 * Returns the move list (indices into MOVES), shortest found within budget.
 */
export function solveCube(cube, nodeBudget) {
  const T = initTables();
  const state = { nodes: 0, budget: nodeBudget, aborted: false };
  const tw0 = twistOf(cube.co), fl0 = flipOf(cube.eo), sl0 = sliceOf(cube.ep);
  const h1 = Math.max(
    T.pruneTwistSlice[tw0 * SLICE_N + sl0],
    T.pruneFlipSlice[fl0 * SLICE_N + sl0],
  );
  let best = null;

  const phase2Coords = (prefix) => {
    let c = cube;
    for (const m of prefix) c = applyMove(c, m);
    return [cornerPermOf(c.cp), udEdgePermOf(c.ep), slicePermOf(c.ep), c];
  };

  // Stage A: a first solution. Grow the phase-1 depth from its lower bound;
  // at the first G1 cube met, finish with a generous phase-2 cap.
  for (let d1 = h1; d1 <= 20 && !best && !state.aborted; d1++) {
    dfsPhase1(T, tw0, fl0, sl0, 0, -1, d1, [], state, (path) => {
      const [cp, ep, sp] = phase2Coords(path);
      const tail = solvePhase2(T, cp, ep, sp, 26 - path.length, state);
      if (tail) {
        best = path.concat(tail);
        return true;
      }
      return false;
    });
  }
  if (!best) return null;

  // Stage B: deepen. Each pass fixes a total-length target one move below
  // the best so far and sweeps the phase-1 depth across its plausible
  // range, running an exact-depth phase-1 search for each depth (tightly
  // pruned, unlike a free walk under the target) and a phase-2 search
  // capped at the moves the target leaves. A pass that finds nothing was
  // exhaustive at that target; the budget can cut a pass short, which
  // ends the loop with the best solution kept.
  const sweepTarget = (target) => {
    const d1Low = Math.max(h1, target - 18);
    const d1High = Math.min(target, h1 + 10);
    for (let d1 = d1Low; d1 <= d1High && !state.aborted; d1++) {
      let improved = false;
      dfsPhase1(T, tw0, fl0, sl0, 0, -1, d1, [], state, (path) => {
        const [cp, ep, sp] = phase2Coords(path);
        const h2 = Math.max(
          T.pruneCornerSlice[cp * SLICE_PERM_N + sp],
          T.pruneEdgeSlice[ep * SLICE_PERM_N + sp],
        );
        if (path.length + h2 > target) return false;
        const tail = solvePhase2(T, cp, ep, sp, target - path.length, state);
        if (tail) {
          best = path.concat(tail);
          improved = true;
          return true;
        }
        return false;
      });
      if (improved) return true;
    }
    return false;
  };

  let target = best.length - 1;
  while (target >= h1 + 2 && !state.aborted) {
    if (sweepTarget(target)) target = best.length - 1;
    else target -= 1;
  }
  return best;
}
