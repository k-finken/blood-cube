import { FACES } from './cube.js';

const MAX_TURNS = 11;

export async function loadBlood(bytes) {
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const blood = instance.exports;
  blood.__wasm_call_ctors?.();

  return {
    solved: blood.cube_solved(),
    turn: (bits, { face, quarters }) => blood.cube_turn(bits, FACES.indexOf(face), quarters),
    refute(bits) {
      const words = MAX_TURNS + 1;
      const out = blood.blood_alloc(words * 4, 16) >>> 0;
      const count = blood.cube_refute(bits, out, words);
      const [positions, ...codes] = new Uint32Array(blood.memory.buffer, out, count + 1);
      blood.blood_free(out, words * 4);
      return {
        positions,
        turns: codes.map((code) => ({ face: FACES[code >> 2], quarters: code & 3 })),
      };
    },
  };
}
