// The WebAssembly build and the native build must agree on every byte, or a link would show another bug than the one that was found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { World } from '../web/rewound.mjs';

const root = new URL('..', import.meta.url);
const module = await WebAssembly.compile(readFileSync(new URL('build/rewound.wasm', root)));
const load = (file) => {
  const world = JSON.parse(readFileSync(new URL(`demo/${file}`, root), 'utf8'));
  return { name: world.name, faults: 3, until_ms: 600_000, nodes: world.nodes.map((n) => ({ name: n.name, crashes: n.crashes, code: readFileSync(new URL(`demo/${n.file}`, root), 'utf8') })) };
};
const native = (file, faults) => {
  const { stdout } = { stdout: execFileSync(new URL('build/rewound', root).pathname, ['replay', `demo/${file}`, faults, '--json'], { cwd: root.pathname, encoding: 'utf8' }) };
  return stdout.trimEnd();
};
const toText = (faults) => faults.map((f) => `${f.site}.${f.nth}=${f.value}`).join(',');

test('imports nothing', () => assert.deepEqual(WebAssembly.Module.imports(module), []));

const lists = ['', 'crash:shop.3=1', 'crash:shop.3=2', 'crash:shop.3=5', 'lose:warehouse>shop.1=1', 'slow:payments>shop.1=3', 'lose:shop>payments.1=1,crash:shop.6=4', 'slow:shop>warehouse.1=3,crash:shop.4=2'];
for (const file of ['world.json', 'world-write-first.json', 'world-key.json']) {
  test(`${file} runs the same natively and in WebAssembly`, async () => {
    const world = await World.open(module, load(file));
    for (const faults of lists) assert.equal(world.replay(faults), native(file, faults), faults);
    world.close();
  });
}

test('one world gives the same bytes each time, whatever ran before', async () => {
  const world = await World.open(module, load('world.json'));
  const first = world.replay('crash:shop.3=1');
  world.search(1, 50);
  world.replay('lose:warehouse>shop.1=1');
  assert.equal(world.replay('crash:shop.3=1'), first);
  world.close();
});

test('the fewest faults still break the world in the same way', async () => {
  for (const [file, why] of [
    ['world.json', ['order 1 shipped twice']],
    // A write that nobody flushed is gone after a power cut, so this one breaks in both ways.
    ['world-write-first.json', ['order 1 never shipped', 'order 1 shipped twice']],
  ]) {
    const seen = new Set();
    const world = await World.open(module, load(file));
    for (let seed = 1; seed < 2000; seed += 100) {
      const found = world.search(seed, 500);
      assert.ok(why.includes(found.broken), found.broken);
      seen.add(found.broken);
      assert.equal(found.fewest.length, 1);
      assert.equal(JSON.parse(world.replay(toText(found.fewest))).broken, found.broken);
    }
    assert.equal(seen.size, why.length);
    world.close();
  }
});

test('the repair with a key survives', async () => {
  const world = await World.open(module, load('world-key.json'));
  const began = performance.now();
  assert.equal(world.search(1, 1000).broken, null);
  console.log(`# ${Math.round((performance.now() - began))} ms for 1000 worlds in WebAssembly`);
  world.close();
});
