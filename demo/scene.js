import { AXIS, LAYERS, NORMALS, rotate, stickers, turnAngle, turnName } from './cube.js';

// How many 2x2 positions are exactly N turns away from any given position.
export const SHELLS = [1, 9, 54, 321, 1847, 9992, 50136, 227536, 870072, 1887748, 623800, 2644];
const POSITIONS_PER_DOT = 12;

const BLACK = '#090405';
const BONE = '#f4e9e4';
const DIM = '#927a78';
const RED = '#f0263f';
const COLORS = {
  U: [244, 238, 230], D: [250, 204, 32], R: [214, 24, 48], L: [255, 116, 28], F: [22, 160, 92], B: [30, 92, 214],
};
// The line in src/impossible.blood that makes the claim.
const CLAIM = 'if c == goal { broken.push(solved()) }';
const LIGHT = [0.36, 0.8, 0.48];

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function timeline(run) {
  const scramble = 1.4;
  const claim = scramble + run.scramble.length * 0.24 + 0.5;
  const search = claim + 3;
  const refuted = search + 5.6;
  const replay = refuted + 2.6;
  const done = replay + run.turns.length * 0.48 + 0.2;
  return { scramble, claim, search, refuted, replay, done, end: done + 4 };
}

function makeDots() {
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const dots = [];
  SHELLS.forEach((count, depth) => {
    if (depth === 0) return;
    const shown = Math.max(Math.round(count / POSITIONS_PER_DOT), Math.min(count, 60));
    for (let i = 0; i < shown; i++) {
      const angle = random() * Math.PI * 2;
      const radius = ringRadius(depth) + (random() + random() - 1) * 0.4;
      const lift = (random() + random() + random() - 1.5) * 0.5;
      dots.push(Math.cos(angle) * radius, lift, Math.sin(angle) * radius, depth + random() * 0.8);
    }
  });
  return new Float32Array(dots);
}

function ringRadius(depth) {
  return 2.1 + depth * 1.02;
}

export function createScene(makeCanvas) {
  const dots = makeDots();
  let cloud;

  function drawCloud(ctx, width, height, view, reach, strength) {
    if (!cloud || cloud.width !== width || cloud.height !== height) {
      const canvas = makeCanvas(width, height);
      const cloudCtx = canvas.getContext('2d');
      cloud = { width, height, canvas, ctx: cloudCtx, image: cloudCtx.createImageData(width, height), heat: new Float32Array(width * height) };
    }
    const { heat, image } = cloud;
    heat.fill(0);
    const [r, u, f] = view.basis;
    const pixel = (width * height) / (1080 * 1080);
    for (let i = 0; i < dots.length; i += 4) {
      const age = reach - dots[i + 3];
      if (age < 0) continue;
      const x = dots[i], y = dots[i + 1], z = dots[i + 2];
      const depth = view.distance - (x * f[0] + y * f[1] + z * f[2]);
      if (depth < 1) continue;
      const scale = view.focal / depth;
      const px = (view.cx + (x * r[0] + y * r[1] + z * r[2]) * scale) | 0;
      const py = (view.cy - (x * u[0] + y * u[1] + z * u[2]) * scale) | 0;
      if (px < 0 || py < 0 || px >= width || py >= height) continue;
      const outer = dots[i + 3] >= 11 || dots[i + 3] < 7 ? 3 : 1;
      heat[py * width + px] += (0.5 + 2.4 * Math.exp(-age * 1.8)) * outer * pixel;
    }
    const data = image.data;
    for (let i = 0; i < heat.length; i++) {
      const h = 1 - Math.exp(-heat[i] * strength);
      data[i * 4] = 255 * Math.min(1, h * 1.5);
      data[i * 4 + 1] = 210 * h * h * h;
      data[i * 4 + 2] = 40 * h + 160 * h * h * h * h;
      data[i * 4 + 3] = 255;
    }
    cloud.ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(cloud.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  function draw(ctx, width, height, time, run) {
    const at = timeline(run);
    const unit = Math.min(width, height) / 1080;
    const out = ease((time - at.search) / 1.6) * (1 - ease((time - at.refuted - 1.5) / 1.1));
    const view = camera(width, height, {
      yaw: -0.62 + Math.sin(time * 0.35) * 0.16,
      pitch: 0.5 + out * 0.42,
      distance: mix(13.4, 41, out),
      focal: 1500 * unit,
      lift: out * 48 * unit,
    });

    ctx.fillStyle = BLACK;
    ctx.fillRect(0, 0, width, height);
    const glow = ctx.createRadialGradient(view.cx, view.cy, 0, view.cx, view.cy, 620 * unit);
    glow.addColorStop(0, 'rgba(150, 12, 32, 0.42)');
    glow.addColorStop(1, 'rgba(150, 12, 32, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const progress = clamp((time - at.search - 0.5) / (at.refuted - at.search - 0.5));
    const reach = progress * (run.turns.length + 1.2);
    if (out > 0.01) drawCloud(ctx, width, height, view, reach, out * (1 - 0.45 * ease((time - at.refuted) / 0.4)));

    drawCube(ctx, view, pose(time, at, run));
    if (out > 0.01) drawPath(ctx, view, run, ease((time - at.refuted) / 0.9), out, unit);
    drawWords(ctx, width, height, time, at, run, unit, reach);
  }

  return { draw };
}

function camera(width, height, { yaw, pitch, distance, focal, lift }) {
  const f = [Math.sin(-yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, Math.sin(yaw)];
  const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  return { basis: [r, u, f], distance, focal, cx: width / 2, cy: height / 2 - lift };
}

function project(view, p) {
  const [r, u, f] = view.basis;
  const scale = view.focal / (view.distance - dot(p, f));
  return [view.cx + dot(p, r) * scale, view.cy - dot(p, u) * scale];
}

function pose(time, at, run) {
  const playing = time < at.replay
    ? { turns: run.scramble, states: run.scrambleStates, clock: (time - at.scramble) / 0.24 }
    : { turns: run.turns, states: run.states, clock: (time - at.replay) / 0.48 };
  const step = Math.floor(playing.clock);
  if (step < 0) return { bits: playing.states[0] };
  if (step >= playing.turns.length) return { bits: playing.states[playing.turns.length] };
  return { bits: playing.states[step], turn: playing.turns[step], amount: ease((playing.clock - step) / 0.86) };
}

function outline(size, radius) {
  const points = [];
  for (const [x, y, start] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= 5; i++) {
      const angle = (start + i / 5) * (Math.PI / 2);
      points.push([x * (size - radius) + Math.cos(angle) * radius, y * (size - radius) + Math.sin(angle) * radius]);
    }
  }
  return points;
}
const BODY = outline(0.985, 0.13);
const STICKER = outline(0.86, 0.2);

function drawCube(ctx, view, { bits, turn, amount = 0 }) {
  const eye = view.basis[2].map((n) => n * view.distance);
  const axis = turn && AXIS[turn.face];
  const angle = turn ? turnAngle(turn.quarters) * amount : 0;
  const spin = (v, moving) => (moving ? rotate(v, axis, angle) : v);
  const pieces = stickers(bits).map((piece) => {
    const moving = Boolean(turn) && LAYERS[turn.face].includes(piece.slot);
    const center = spin(piece.at, moving);
    const near = -Math.hypot(...center.map((n, i) => n - eye[i]));
    const layer = turn ? (moving === (eye[axis] > 0) ? 1000 : 0) : 0;
    return { ...piece, moving, center, order: layer + near };
  });
  pieces.sort((a, b) => a.order - b.order);

  for (const { at, colors, moving } of pieces) {
    for (const [side, normal] of Object.entries(NORMALS)) {
      const n = spin(normal, moving);
      const middle = at.map((c, i) => c + normal[i]);
      const world = spin(middle, moving);
      if (dot(n, eye) - dot(n, world) <= 0) continue;
      const a = [normal[1], normal[2], normal[0]].map(Math.abs);
      const b = [normal[2], normal[0], normal[1]].map(Math.abs);
      const place = ([x, y], lift) => project(view, spin(middle.map((c, i) => c + a[i] * x + b[i] * y + normal[i] * lift), moving));
      const light = 0.5 + 0.55 * Math.max(0, dot(n, LIGHT));
      fill(ctx, BODY.map((p) => place(p, 0)), `rgb(${26 * light}, ${17 * light}, ${19 * light})`);
      const color = COLORS[colors[side]];
      if (!color) continue;
      const shape = STICKER.map((p) => place(p, 0.015));
      const top = shape.reduce((low, p) => (p[1] < low[1] ? p : low));
      const bottom = shape.reduce((high, p) => (p[1] > high[1] ? p : high));
      const shade = ctx.createLinearGradient(...top, ...bottom);
      shade.addColorStop(0, rgb(color, light * 1.1, 14));
      shade.addColorStop(1, rgb(color, light * 0.84, 0));
      fill(ctx, shape, shade);
    }
  }
}

function rgb(color, light, lift) {
  return `rgb(${color.map((c) => Math.min(255, c * light + lift)).join(', ')})`;
}

function fill(ctx, points, style) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = style;
  ctx.fill();
}

function drawPath(ctx, view, run, amount, opacity, unit) {
  if (amount <= 0) return;
  const points = [0, ...run.turns.keys()].map((_, depth) => {
    const angle = 1.25 - depth * 0.24 + Math.sin(depth * 2.1) * 0.07;
    const radius = depth === 0 ? 1.9 : ringRadius(depth);
    return project(view, [Math.cos(angle) * radius, 0, Math.sin(angle) * radius]);
  });
  const reached = amount * run.turns.length;
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = BONE;
  ctx.lineWidth = 4 * unit;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i <= Math.ceil(reached); i++) {
    const part = Math.min(1, reached - i + 1);
    ctx.lineTo(mix(points[i - 1][0], points[i][0], part), mix(points[i - 1][1], points[i][1], part));
  }
  ctx.stroke();
  for (let i = 1; i <= reached; i++) {
    ctx.beginPath();
    ctx.arc(...points[i], (i === run.turns.length ? 15 : 7) * unit, 0, Math.PI * 2);
    ctx.fillStyle = i === run.turns.length ? RED : BONE;
    ctx.fill();
    if (i === run.turns.length) ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawWords(ctx, width, height, time, at, run, unit, reach) {
  const left = (width - Math.min(width, 1080 * unit * 1.25)) / 2 + 64 * unit;
  const during = (from, to) => ease((time - from) / 0.3) * (1 - ease((time - to + 0.25) / 0.25));
  const write = (text, x, y, size, color, alpha, font = 'Anton') => {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.font = `${size * unit}px "${font}"`;
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  };
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const headline = (text, from, to, color = BONE) => write(text, left, 128 * unit, 74, color, during(from, to));
  const bottom = height - 70 * unit;

  headline(run.turns.length === 11 ? '11 turns from solved.' : 'Scrambled.', 0.1, at.claim);
  headline('Claim: this has no solution.', at.claim, at.search);
  headline(run.turns.length === 11 ? 'Checking every position.' : 'Checking, turn by turn.', at.search, at.refuted);
  headline('Counterexample found.', at.refuted, at.replay, RED);
  headline('The counterexample solves it.', at.replay, at.done);
  headline(`Solved in ${run.turns.length} turn${run.turns.length === 1 ? '' : 's'}.`, at.done, Infinity);

  const typed = CLAIM.slice(0, Math.max(0, Math.floor((time - at.claim - 0.3) * 30)));
  write(typed, left, bottom, 40, BONE, during(at.claim, at.search), 'JetBrains Mono');

  let seen = 0;
  SHELLS.forEach((count, depth) => { seen += count * clamp(reach - depth + 1); });
  const positions = time >= at.refuted ? run.positions : Math.min(run.positions, Math.round(seen));
  const counting = during(at.search + 0.3, at.replay);
  write(positions.toLocaleString('en-US'), left, bottom - 44 * unit, 92, BONE, counting);
  write('positions reached', left, bottom, 30, DIM, counting, 'JetBrains Mono');

  const listing = during(at.replay, Infinity);
  if (listing > 0) {
    const current = Math.floor((time - at.replay) / 0.48);
    const gap = Math.min(84, 952 / run.turns.length) * unit;
    run.turns.forEach((turn, i) => {
      const color = i === current ? RED : i < current ? BONE : '#5a4243';
      write(turnName(turn), left + i * gap, bottom, 54, color, listing);
    });
  }
}
