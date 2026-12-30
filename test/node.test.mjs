// demo/shop.js is not written for the simulator: the same file, in a real Node process with a real disk and a real `kill -9` at the
// place that the simulator found, ships twice as well.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Serves the handler, and sends what is for `warehouse` to a real port.
const host = (port) => `
  import { createServer } from 'node:http';
  const real = globalThis.fetch;
  globalThis.fetch = (url, init) => real(String(url).replace('http://warehouse', 'http://127.0.0.1:${port}'), init);
  const { default: shop } = await import(${JSON.stringify(new URL('../demo/shop.js', import.meta.url).href)});
  createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const answer = await shop.fetch(new Request('http://shop' + req.url, { method: req.method, headers: req.headers, body: Buffer.concat(chunks) }));
    res.writeHead(answer.status).end(await answer.text());
  }).listen(0, '127.0.0.1', function () { console.log(this.address().port); });`;

const start = async (dir, warehouse) => {
  const child = spawn(process.execPath, ['--input-type=module', '-e', host(warehouse)], { cwd: dir, stdio: ['ignore', 'pipe', 'inherit'] });
  const port = await new Promise((resolve) => child.stdout.once('data', (d) => resolve(+d)));
  return { child, send: () => fetch(`http://127.0.0.1:${port}/webhook`, { method: 'POST', body: '{"id":"evt_1","order":"order 1"}' }).then((r) => r.text(), () => 'no answer') };
};

test('the same file ships twice in real Node after a real kill', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'shop-'));
  let shipped = 0, shop, isDeadly = true;
  const warehouse = createServer((req, res) => {
    req.resume();
    req.on('end', () => { shipped++; if (isDeadly) shop.child.kill('SIGKILL'); res.end('{"parcel":1}'); });
  });
  await new Promise((resolve) => warehouse.listen(0, '127.0.0.1', resolve));
  try {
    shop = await start(dir, warehouse.address().port);
    assert.equal(await shop.send(), 'no answer');
    isDeadly = false;
    shop = await start(dir, warehouse.address().port);
    assert.equal(await shop.send(), 'ok');
    assert.equal(await shop.send(), 'already handled');
    assert.equal(shipped, 2);
    assert.equal(readFileSync(join(dir, 'handled.json'), 'utf8'), '["evt_1"]');
  } finally { shop?.child.kill('SIGKILL'); warehouse.close(); warehouse.closeAllConnections(); rmSync(dir, { recursive: true }); }
});
