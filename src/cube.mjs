// Cubie model of the 3x3x3 cube, written for this entry.
//
// A cube is four arrays: cp/co hold the permutation and orientation of the
// eight corners (URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB) and ep/eo the same
// for the twelve edges (UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR).
// The facelet string of an instance follows Kociemba's order (faces
// U, R, F, D, L, B, nine facelets each, row by row as seen from outside),
// exactly as the competition's cube definition fixes it.
//
// Multiplying a cube c by a move m replaces every cubie by the one the move
// brings into its place: new.cp[i] = c.cp[m.cp[i]], and orientations add
// modulo 3 (corners) or 2 (edges). The six basic quarter turns below are
// the physical facts of the cube under that convention.

export const FACE_NAMES = 'URFDLB';

// The six clockwise quarter turns, faces in the order U, R, F, D, L, B.
export const BASIC_MOVES = [
  // U
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// All 18 moves of the half-turn metric: move index = face * 3 + (power - 1),
// power 1, 2, 3 being a quarter, half and three-quarter turn of the face.
export const MOVES = [];
for (let face = 0; face < 6; face++) {
  let acc = identityCube();
  for (let power = 1; power <= 3; power++) {
    acc = multiplyCubes(acc, BASIC_MOVES[face]);
    MOVES.push(acc);
  }
}

export function identityCube() {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function multiplyCubes(a, m) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = a.cp[m.cp[i]];
    co[i] = (a.co[m.cp[i]] + m.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = a.ep[m.ep[i]];
    eo[i] = (a.eo[m.ep[i]] + m.eo[i]) & 1;
  }
  return { cp, co, ep, eo };
}

export function applyMove(cube, moveIndex) {
  return multiplyCubes(cube, MOVES[moveIndex]);
}

export function moveName(moveIndex) {
  const face = FACE_NAMES[(moveIndex / 3) | 0];
  const power = (moveIndex % 3) + 1;
  return power === 1 ? face : power === 2 ? face + '2' : face + "'";
}

export function parseMoveName(token) {
  const face = FACE_NAMES.indexOf(token[0]);
  if (face < 0 || token.length > 2) return -1;
  const power = token.length === 1 ? 1 : token[1] === '2' ? 2 : token[1] === "'" ? 3 : -1;
  return power < 0 ? -1 : face * 3 + (power - 1);
}

// Where each corner and edge shows its stickers in the 54-letter string:
// the U or D face's slot first for corners, then the two side slots in the
// order the competition's net lists them.
const CORNER_FACELETS = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELETS = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_COLORS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLORS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** Parse a 54-letter facelet string into a cubie cube, or null if it names no cube. */
export function fromFacelets(text) {
  if (typeof text !== 'string' || text.length !== 54) return null;
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    // The corner's orientation is the slot holding its U or D colour.
    let ori = 0;
    while (ori < 3) {
      const c = text[CORNER_FACELETS[i][ori]];
      if (c === 'U' || c === 'D') break;
      ori++;
    }
    if (ori === 3) return null;
    const head = text[CORNER_FACELETS[i][ori]];
    const next = text[CORNER_FACELETS[i][(ori + 1) % 3]];
    const last = text[CORNER_FACELETS[i][(ori + 2) % 3]];
    let found = -1;
    for (let j = 0; j < 8; j++) {
      if (CORNER_COLORS[j][0] === head && CORNER_COLORS[j][1] === next && CORNER_COLORS[j][2] === last) {
        found = j;
        break;
      }
    }
    if (found < 0) return null;
    cp[i] = found;
    co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = text[EDGE_FACELETS[i][0]];
    const b = text[EDGE_FACELETS[i][1]];
    let found = -1, flip = 0;
    for (let j = 0; j < 12; j++) {
      if (EDGE_COLORS[j][0] === a && EDGE_COLORS[j][1] === b) { found = j; flip = 0; break; }
      if (EDGE_COLORS[j][0] === b && EDGE_COLORS[j][1] === a) { found = j; flip = 1; break; }
    }
    if (found < 0) return null;
    ep[i] = found;
    eo[i] = flip;
  }
  return { cp, co, ep, eo };
}

/** Render a cubie cube back to its 54-letter facelet string. */
export function toFacelets(cube) {
  const out = new Array(54);
  for (let f = 0; f < 6; f++) out[9 * f + 4] = FACE_NAMES[f];
  for (let i = 0; i < 8; i++) {
    const colors = CORNER_COLORS[cube.cp[i]];
    for (let k = 0; k < 3; k++) out[CORNER_FACELETS[i][(k + cube.co[i]) % 3]] = colors[k];
  }
  for (let i = 0; i < 12; i++) {
    const colors = EDGE_COLORS[cube.ep[i]];
    out[EDGE_FACELETS[i][cube.eo[i]]] = colors[0];
    out[EDGE_FACELETS[i][1 - cube.eo[i]]] = colors[1];
  }
  return out.join('');
}

export function isSolved(cube) {
  for (let i = 0; i < 8; i++) if (cube.cp[i] !== i || cube.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (cube.ep[i] !== i || cube.eo[i] !== 0) return false;
  return true;
}
