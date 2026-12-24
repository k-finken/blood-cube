import { readFile } from 'node:fs/promises';

import { loadBlood } from './blood.js';
import { undo } from './cube.js';

export const load = async () => loadBlood(await readFile(new URL('./cube.wasm', import.meta.url)));

export const HARDEST = "F R' U' R' U2 R' F U R' U R2".split(' ').map((name) => ({
  face: name[0],
  quarters: name[1] === '2' ? 2 : name[1] === "'" ? 3 : 1,
}));

export const states = (blood, start, turns) =>
  turns.reduce((all, turn) => [...all, blood.turn(all.at(-1), turn)], [start]);

export function solve(blood, start) {
  const { turns, positions } = blood.refute(start);
  const scramble = undo(turns);
  return {
    turns, positions, scramble,
    states: states(blood, start, turns),
    scrambleStates: states(blood, blood.solved, scramble),
  };
}
