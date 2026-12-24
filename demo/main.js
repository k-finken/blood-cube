import { loadBlood } from './blood.js';
import { FACES, undo } from './cube.js';
import { createScene, timeline } from './scene.js';

const MAX_PIXELS = 1_400_000;
const INTRO = { positions: 3674160, turns: ['R2', 'U3', 'R1', 'U3', 'F3', 'R1', 'U2', 'R1', 'U1', 'R1', 'F3'].map(parse) };

const canvas = document.querySelector('#cube');
const ctx = canvas.getContext('2d');
const claimButton = document.querySelector('#claim');
const status = document.querySelector('#status');
const scene = createScene((width, height) => Object.assign(document.createElement('canvas'), { width, height }));

const [blood] = await Promise.all([
  fetch(new URL('./cube.wasm', import.meta.url)).then((r) => r.arrayBuffer()).then(loadBlood),
  document.fonts.load('20px Anton'),
  document.fonts.load('20px "JetBrains Mono"'),
]);

let worker;
let mode = 'playing';
let run = { ...scrambled(undo(INTRO.turns)), ...solved(undo(INTRO.turns), INTRO) };
let time = matchMedia('(prefers-reduced-motion: reduce)').matches ? timeline(run).done + 1 : 0;

function parse(code) {
  return { face: code[0], quarters: Number(code[1]) };
}

function duration(seconds) {
  return seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${seconds.toFixed(1)} seconds`;
}

function follow(start, turns) {
  const states = [start];
  for (const turn of turns) states.push(blood.turn(states.at(-1), turn));
  return states;
}

function scrambled(scramble) {
  return { scramble, scrambleStates: follow(blood.solved, scramble), turns: [], states: [], positions: 0 };
}

function solved(scramble, { turns, positions }) {
  return { turns, positions, states: follow(follow(blood.solved, scramble).at(-1), turns) };
}

function compose(scramble) {
  worker?.terminate();
  if (mode !== 'composing') time = 1.4;
  mode = 'composing';
  run = scrambled(scramble);
  claimButton.disabled = run.scrambleStates.at(-1) === blood.solved;
}

function claim() {
  claimButton.disabled = true;
  mode = 'checking';
  status.textContent = 'Blood is checking your claim in this tab…';
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    worker.terminate();
    run = { ...run, ...solved(run.scramble, data) };
    mode = 'playing';
    status.textContent = `Refuted in ${duration(data.seconds)}: ${data.turns.length} turns, ${data.positions.toLocaleString('en-US')} positions reached.`;
  };
  worker.onerror = () => {
    worker.terminate();
    mode = 'composing';
    claimButton.disabled = false;
    status.textContent = 'The search ran out of room. It can need over 1 GB of memory, so try a shorter scramble or a computer.';
  };
  worker.postMessage(run.scrambleStates.at(-1));
}

function shuffle() {
  const scramble = [];
  while (scramble.length < 11) {
    const face = FACES[Math.floor(Math.random() * 3)];
    if (face !== scramble.at(-1)?.face) scramble.push({ face, quarters: 1 + Math.floor(Math.random() * 3) });
  }
  mode = 'shuffling';
  compose(scramble);
  if (!claimButton.disabled) claim();
}

for (const button of document.querySelectorAll('[data-turn]')) {
  button.onclick = () => {
    compose([...(mode === 'composing' ? run.scramble : []), parse(button.dataset.turn)]);
    status.textContent = 'Keep turning, then make your claim.';
  };
}
document.querySelector('#shuffle').onclick = shuffle;
claimButton.onclick = claim;

let last = performance.now();
function frame(now) {
  const at = timeline(run);
  const hold = { composing: at.claim - 0.3, checking: at.search - 0.3, playing: Infinity }[mode];
  time = Math.min(hold, time + Math.min(0.1, (now - last) / 1000));
  last = now;

  const box = canvas.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio, Math.sqrt(MAX_PIXELS / (box.width * box.height)));
  const width = Math.round(box.width * scale);
  const height = Math.round(box.height * scale);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  scene.draw(ctx, width, height, time, run);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
