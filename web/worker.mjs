/// Runs worlds away from the page. A program that never stops blocks only this worker, and the page can end it.
import { World } from './rewound.mjs';

const module = WebAssembly.compileStreaming(fetch(new URL('rewound.wasm', import.meta.url)));
let world, open = '';

onmessage = async ({ data: { id, scenario, faults, seed, count } }) => {
  try {
    const key = JSON.stringify(scenario);
    if (key !== open) {
      open = '';
      world?.close();
      world = undefined;
      world = await World.open(await module, scenario);
      open = key;
    }
    postMessage({ id, ok: faults === undefined ? world.search(seed, count) : JSON.parse(world.replay(faults)) });
  } catch (e) {
    world = undefined; open = '';
    postMessage({ id, error: String(e?.message ?? e) });
  }
};
