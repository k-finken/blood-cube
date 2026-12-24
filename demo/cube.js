export const FACES = ['U', 'R', 'F'];
export const LAYERS = { U: [0, 1, 2, 3], R: [0, 3, 4, 7], F: [0, 1, 4, 5] };
export const AXIS = { U: 1, R: 0, F: 2 };

export const SLOTS = [
  { at: [1, 1, 1], sides: 'URF' },
  { at: [-1, 1, 1], sides: 'UFL' },
  { at: [-1, 1, -1], sides: 'ULB' },
  { at: [1, 1, -1], sides: 'UBR' },
  { at: [1, -1, 1], sides: 'DFR' },
  { at: [-1, -1, 1], sides: 'DLF' },
  { at: [-1, -1, -1], sides: 'DBL' },
  { at: [1, -1, -1], sides: 'DRB' },
];

export const NORMALS = {
  U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1],
};

export function stickers(bits) {
  return SLOTS.map(({ at, sides }, slot) => {
    const corner = Number((bits >> BigInt(slot * 8)) & 0xffn);
    const piece = SLOTS[corner >> 2].sides;
    const twist = corner & 3;
    const colors = {};
    for (let n = 0; n < 3; n++) colors[sides[(n + twist) % 3]] = piece[n];
    return { slot, at, colors };
  });
}

export function turnAngle(quarters) {
  return quarters === 3 ? Math.PI / 2 : (-Math.PI / 2) * quarters;
}

export function rotate(v, axis, angle) {
  const a = (axis + 1) % 3;
  const b = (axis + 2) % 3;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const out = [...v];
  out[a] = v[a] * c - v[b] * s;
  out[b] = v[a] * s + v[b] * c;
  return out;
}

export function turnName({ face, quarters }) {
  return face + ['', '', '2', '’'][quarters];
}

export function undo(turns) {
  return turns.map(({ face, quarters }) => ({ face, quarters: 4 - quarters })).reverse();
}
