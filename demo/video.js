import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { createCanvas, GlobalFonts } from '@napi-rs/canvas';

import { createScene, timeline } from './scene.js';
import { HARDEST, load, solve, states } from './run.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const SIZE = 1080;
const FPS = 60;

const fonts = `${root}node_modules/@fontsource`;
GlobalFonts.registerFromPath(`${fonts}/anton/files/anton-latin-400-normal.woff2`, 'Anton');
GlobalFonts.registerFromPath(`${fonts}/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2`, 'JetBrains Mono');

const blood = await load();
const run = solve(blood, states(blood, blood.solved, HARDEST).at(-1));
const canvas = createCanvas(SIZE, SIZE);
const ctx = canvas.getContext('2d');
const scene = createScene(createCanvas);
await mkdir(`${root}out`, { recursive: true });

const stills = process.argv.slice(2).map(Number);
for (const time of stills) {
  scene.draw(ctx, SIZE, SIZE, time, run);
  await writeFile(`${root}out/still-${time}.png`, await canvas.encode('png'));
}

if (stills.length === 0) {
  const ffmpeg = spawn('ffmpeg', [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${SIZE}x${SIZE}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${root}out/blood-cube.mp4`,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round(timeline(run).end * FPS);
  for (let frame = 0; frame < frames; frame++) {
    scene.draw(ctx, SIZE, SIZE, frame / FPS, run);
    if (!ffmpeg.stdin.write(Buffer.from(canvas.data()))) await once(ffmpeg.stdin, 'drain');
  }
  ffmpeg.stdin.end();
  const [code] = await once(ffmpeg, 'close');
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
}
