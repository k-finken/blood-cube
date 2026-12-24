import { loadBlood } from './blood.js';

self.onmessage = async ({ data: bits }) => {
  const response = await fetch(new URL('./cube.wasm', import.meta.url));
  const blood = await loadBlood(await response.arrayBuffer());
  const started = performance.now();
  const proof = blood.refute(bits);
  self.postMessage({ ...proof, seconds: (performance.now() - started) / 1000 });
};
