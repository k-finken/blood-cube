import assert from 'node:assert/strict';
import test from 'node:test';

import { AXIS, FACES, LAYERS, NORMALS, rotate, stickers, turnAngle } from './cube.js';
import { HARDEST, load, solve, states } from './run.js';

const blood = await load();

const visible = (bits, turn) =>
  stickers(bits).flatMap(({ slot, at, colors }) => {
    const spin = (v) => (turn && LAYERS[turn.face].includes(slot) ? rotate(v, AXIS[turn.face], turnAngle(turn.quarters)) : v);
    return Object.entries(colors).map(([side, color]) =>
      [...spin(at), ...spin(NORMALS[side])].map((n) => Math.round(n) + 0).join() + color);
  }).sort();

test('every drawn turn ends on the position Blood computes', () => {
  for (const face of FACES) {
    for (const quarters of [1, 2, 3]) {
      const turn = { face, quarters };
      const start = blood.turn(blood.solved, { face: 'R', quarters: 1 });
      assert.deepEqual(visible(start, turn), visible(blood.turn(start, turn)));
    }
  }
});

test('the wasm build solves the hardest scramble in 11', () => {
  const run = solve(blood, states(blood, blood.solved, HARDEST).at(-1));
  assert.equal(run.turns.length, 11);
  assert.equal(run.states.at(-1), blood.solved);
  assert.equal(run.positions, 3674160);
});
