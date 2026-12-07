// Coordinates, move tables and pruning tables for the two-phase search.
//
// Phase 1 works in three coordinates of the cube: corner twist (3^7 = 2187),
// edge flip (2^11 = 2048) and the slice coordinate, which says which four of
// the twelve edge places hold the middle-layer edges (C(12,4) = 495). A cube
// is in the subgroup G1 exactly when twist and flip are 0 and the slice
// coordinate is the solved one.
//
// Phase 2 (inside G1) works in the permutation coordinates: corner
// permutation (8! = 40320), the permutation of the eight U/D edges (40320)
// and the permutation of the four slice edges (4! = 24).
//
// Every move table is built by taking a representative cube for each
// coordinate value, applying the move on the cubie model, and reading the
// coordinate back — no table is copied from anywhere. The pruning tables
// are breadth-first distances from the solved coordinate pairs.

import { MOVES, identityCube, multiplyCubes } from './cube.mjs';

export const TWIST_N = 2187;
export const FLIP_N = 2048;
export const SLICE_N = 495;
export const PERM_N = 40320;
export const SLICE_PERM_N = 24;

// The ten moves that keep a cube inside G1, as indices into MOVES:
// U, U2, U', D, D2, D', R2, F2, L2, B2.
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];

// ---- coordinate extraction -------------------------------------------------

export function twistOf(co) {
  let t = 0;
  for (let i = 0; i < 7; i++) t = t * 3 + co[i];
  return t;
}

export function flipOf(eo) {
  let f = 0;
  for (let i = 0; i < 11; i++) f = f * 2 + eo[i];
  return f;
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

/** Rank of a permutation of 0..n-1 in the factorial number system. */
export function permRank(perm) {
  const n = perm.length;
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (perm[j] < perm[i]) smaller++;
    rank += smaller * FACT[n - 1 - i];
  }
  return rank;
}

/** The permutation of 0..n-1 with the given factorial rank. */
export function permFromRank(rank, n) {
  const perm = new Array(n);
  const free = [];
  for (let i = 0; i < n; i++) free.push(i);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const pick = (rank / f) | 0;
    rank -= pick * f;
    perm[i] = free.splice(pick, 1)[0];
  }
  return perm;
}

// Slice coordinate: rank of the 12-bit mask of slice-edge places among all
// masks with four bits set, in increasing numeric order of the mask.
const MASK_OF_RANK = new Uint16Array(SLICE_N);
const RANK_OF_MASK = new Int16Array(4096).fill(-1);
{
  let r = 0;
  for (let mask = 0; mask < 4096; mask++) {
    let bits = 0;
    for (let m = mask; m; m >>= 1) bits += m & 1;
    if (bits === 4) {
      MASK_OF_RANK[r] = mask;
      RANK_OF_MASK[mask] = r;
      r++;
    }
  }
}
export const SLICE_SOLVED = RANK_OF_MASK[0b111100000000];

export function sliceOf(ep) {
  let mask = 0;
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) mask |= 1 << i;
  return RANK_OF_MASK[mask];
}

export function cornerPermOf(cp) {
  return permRank(cp);
}

export function udEdgePermOf(ep) {
  return permRank(ep.slice(0, 8));
}

export function slicePermOf(ep) {
  return permRank([ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8]);
}

// ---- representatives ---------------------------------------------------------

function repForTwist(t) {
  const cube = identityCube();
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    cube.co[i] = t % 3;
    sum += cube.co[i];
    t = (t / 3) | 0;
  }
  cube.co[7] = (3 - (sum % 3)) % 3;
  return cube;
}

function repForFlip(f) {
  const cube = identityCube();
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    cube.eo[i] = (f >> (10 - i)) & 1;
    sum += cube.eo[i];
  }
  cube.eo[11] = sum & 1;
  return cube;
}

function repForSlice(s) {
  const cube = identityCube();
  const mask = MASK_OF_RANK[s];
  let sliceEdge = 8, plainEdge = 0;
  for (let pos = 0; pos < 12; pos++) {
    cube.ep[pos] = (mask >> pos) & 1 ? sliceEdge++ : plainEdge++;
  }
  return cube;
}

function repForCornerPerm(r) {
  const cube = identityCube();
  cube.cp = permFromRank(r, 8);
  return cube;
}

function repForUdEdgePerm(r) {
  const cube = identityCube();
  const perm = permFromRank(r, 8);
  for (let i = 0; i < 8; i++) cube.ep[i] = perm[i];
  return cube;
}

function repForSlicePerm(r) {
  const cube = identityCube();
  const perm = permFromRank(r, 4);
  for (let i = 0; i < 4; i++) cube.ep[8 + i] = 8 + perm[i];
  return cube;
}

// ---- table construction ------------------------------------------------------

function buildMoveTable(size, repFor, extract, moveIndices) {
  const nm = moveIndices.length;
  const table = new Uint16Array(size * nm);
  for (let value = 0; value < size; value++) {
    const rep = repFor(value);
    for (let k = 0; k < nm; k++) {
      table[value * nm + k] = extract(multiplyCubes(rep, MOVES[moveIndices[k]]));
    }
  }
  return table;
}

function buildPruning(moveA, sizeA, moveB, sizeB, nm, startA, startB) {
  const size = sizeA * sizeB;
  const dist = new Uint8Array(size).fill(255);
  const queue = new Int32Array(size);
  let head = 0, tail = 0;
  const start = startA * sizeB + startB;
  dist[start] = 0;
  queue[tail++] = start;
  while (head < tail) {
    const cur = queue[head++];
    const a = (cur / sizeB) | 0;
    const b = cur - a * sizeB;
    const d = dist[cur] + 1;
    const rowA = a * nm, rowB = b * nm;
    for (let k = 0; k < nm; k++) {
      const next = moveA[rowA + k] * sizeB + moveB[rowB + k];
      if (dist[next] === 255) {
        dist[next] = d;
        queue[tail++] = next;
      }
    }
  }
  return dist;
}

let cache = null;

/** Build (once) and return every table the search needs. */
export function initTables() {
  if (cache) return cache;
  const allMoves = [];
  for (let m = 0; m < 18; m++) allMoves.push(m);

  const twistMove = buildMoveTable(TWIST_N, repForTwist, (c) => twistOf(c.co), allMoves);
  const flipMove = buildMoveTable(FLIP_N, repForFlip, (c) => flipOf(c.eo), allMoves);
  const sliceMove = buildMoveTable(SLICE_N, repForSlice, (c) => sliceOf(c.ep), allMoves);

  const cornerPermMove = buildMoveTable(PERM_N, repForCornerPerm, (c) => cornerPermOf(c.cp), PHASE2_MOVES);
  const udEdgePermMove = buildMoveTable(PERM_N, repForUdEdgePerm, (c) => udEdgePermOf(c.ep), PHASE2_MOVES);
  const slicePermMove = buildMoveTable(SLICE_PERM_N, repForSlicePerm, (c) => slicePermOf(c.ep), PHASE2_MOVES);

  const pruneTwistSlice = buildPruning(twistMove, TWIST_N, sliceMove, SLICE_N, 18, 0, SLICE_SOLVED);
  const pruneFlipSlice = buildPruning(flipMove, FLIP_N, sliceMove, SLICE_N, 18, 0, SLICE_SOLVED);
  const pruneCornerSlice = buildPruning(cornerPermMove, PERM_N, slicePermMove, SLICE_PERM_N, 10, 0, 0);
  const pruneEdgeSlice = buildPruning(udEdgePermMove, PERM_N, slicePermMove, SLICE_PERM_N, 10, 0, 0);

  cache = {
    twistMove, flipMove, sliceMove,
    cornerPermMove, udEdgePermMove, slicePermMove,
    pruneTwistSlice, pruneFlipSlice, pruneCornerSlice, pruneEdgeSlice,
  };
  return cache;
}
