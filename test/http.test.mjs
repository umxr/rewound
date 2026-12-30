// `node:http` and the end of a process: what a program sees must be what it sees in Node, natively and in WebAssembly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { World } from '../web/rewound.mjs';

const root = new URL('..', import.meta.url);
const module = await WebAssembly.compile(readFileSync(new URL('build/rewound.wasm', root)));
const command = new URL('build/rewound', root).pathname;

const open = (codes) => World.open(module, { name: 'test', faults: 3, until_ms: 600_000, files: [{ path: '/package.json', text: '{"type":"module"}' }], nodes: Object.entries(codes).map(([name, code]) => ({ name, code, crashes: false })) });
/// Runs programs, given by the name of their machine, with each list of faults, and checks that both builds agree.
const run = async (codes, ...lists) => {
  const dir = mkdtempSync(join(tmpdir(), 'rewound-'));
  const world = await open(codes);
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    for (const [name, code] of Object.entries(codes)) writeFileSync(join(dir, `${name}.js`), code);
    writeFileSync(join(dir, 'world.json'), JSON.stringify({ name: 'test', nodes: Object.keys(codes).map((name) => ({ name, file: `${name}.js` })) }));
    return lists.map((faults) => {
      const native = execFileSync(command, ['replay', join(dir, 'world.json'), faults, '--json'], { encoding: 'utf8' }).trimEnd();
      assert.equal(world.replay(faults), native, faults);
      return JSON.parse(native);
    });
  } finally { world.close(); rmSync(dir, { recursive: true }); }
};
const texts = (run, node, ...kinds) => run.steps.filter((s) => s.node === node && kinds.includes(s.kind)).map((s) => s.text);

const SERVER = `
import http from 'node:http';
let connections = 0;
http.createServer((request, response) => {
  let body = '';
  request.setEncoding('utf8').on('data', (part) => { body += part; }).on('end', () => {
    if (request.url === '/moved') return response.writeHead(302, { location: '/there?a=1' }).end();
    if (request.url === '/dead') return request.socket.destroy();
    response.setHeader('x-parts', ['a', 'b']);
    response.write(request.method + ' ');
    response.end(request.url + ' ' + body + ' ' + (request.headers['x-own'] ?? ''));
  });
}).listen(80);`;

test('node:http serves and asks', async () => {
  const [{ broken, steps }] = await run({
    server: SERVER,
    client: `
      import http from 'node:http';
      import https from 'node:https';
      const ask = (from, url, options, body) => new Promise((resolve) => {
        const request = from.request(url, options, async (response) => {
          let text = '';
          for await (const part of response.setEncoding('utf8')) text += part;
          resolve([response.statusCode, response.headers['x-parts'], text]);
        });
        request.on('error', (e) => resolve([e.code])).end(body);
      });
      const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
      console.log(...await ask(http, 'http://server/one', { method: 'PUT', headers: { 'x-own': 'yes' } }, 'héllo'));
      console.log(...(await Promise.all(['/2', '/3', '/4'].map((path) => ask(http, 'http://server' + path, { agent })))).map((a) => a[2]));
      console.log(...await ask(https, 'https://server/tls', {}));
      console.log(...await ask(http, 'http://server/dead', {}), ...await ask(http, 'http://nobody/', {}));
      agent.destroy();`,
  }, '');
  assert.equal(broken, null);
  assert.deepEqual(texts({ steps }, 'client', 'log'), ['200 a, b PUT /one héllo yes', 'GET /2   GET /3   GET /4  ', '200 a, b GET /tls  ', 'ECONNRESET ENOTFOUND']);
});

test('fetch follows an answer that points elsewhere', async () => {
  const [run1] = await run({
    server: SERVER,
    client: `
      const show = async (init) => { try { const r = await fetch('http://server/moved', init); console.log(r.status, r.redirected, r.url, await r.text()); } catch (e) { console.log(e.message + ': ' + e.cause.message); } };
      await show({ method: 'POST', body: 'x' });
      await show({ redirect: 'manual' });
      await show({ redirect: 'error' });`,
  }, '');
  assert.deepEqual(texts(run1, 'client', 'log'), ['200 true http://server/there?a=1 GET /there?a=1  ', '302 false http://server/moved ', 'fetch failed: unexpected redirect']);
});

test('a lost message kills a server that does not catch it, and it starts again without its memory', async () => {
  const codes = {
    website: `
      for (let i = 0; i < 2; i++) {
        try { console.log(await (await fetch('http://shop/')).text()); } catch (e) { console.log(e.cause.code); }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }`,
    shop: `
      import { createServer } from 'node:http';
      let count = 0;
      createServer(async (_request, response) => {
        count++;
        await fetch('http://mail/', { signal: AbortSignal.timeout(500) });
        response.end('visit ' + count);
      }).listen(80);`,
    mail: `export default { fetch: () => new Response('sent') };`,
  };
  const [calm, lost] = await run(codes, '', 'lose:shop>mail.1=1');
  assert.deepEqual(texts(calm, 'website', 'log'), ['visit 1', 'visit 2']);
  assert.deepEqual(texts(lost, 'website', 'log'), ['ECONNRESET', 'visit 1']);
  assert.deepEqual(texts(lost, 'shop', 'exit', 'boot'), ['nobody handled the rejection TimeoutError: The operation was aborted due to timeout', 'starts again']);
});

test('code that a program loads late does not make one world different from the next', async () => {
  const world = await open({
    client: `for (const path of ['/a', '/b']) try { console.log(await (await fetch('http://server' + path)).text()); } catch { console.log('nothing'); }`,
    server: `
      import { createServer } from 'node:http';
      import { createRequire } from 'node:module';
      const require = createRequire(import.meta.url);
      let count = 0;
      createServer(async (request, response) => {
        const { posix } = require('node:path');
        const { parse } = await import('node:querystring');
        const { inspect } = require('node:util');
        response.end(posix.join('x', request.url) + inspect(parse('a=1')) + ++count);
      }).listen(80);`,
  });
  const lists = ['', 'lose:client>server.1=1', 'slow:server>client.2=2'];
  const first = lists.map((faults) => world.replay(faults));
  assert.deepEqual(texts(JSON.parse(first[0]), 'client', 'log'), ["x/a[Object: null prototype] { a: '1' }1", "x/b[Object: null prototype] { a: '1' }2"]);
  world.search(1, 300);
  assert.deepEqual(lists.map((faults) => world.replay(faults)), first);
  world.close();
});

/// How a process can end, and what it says until then.
const ENDS = {
  'a rejection that nobody handles': `Promise.reject(new Error('no')); setTimeout(() => console.log('never'), 10);`,
  'a rejection that is no error': `Promise.reject('just text');`,
  'a rejection that somebody handles in the same turn': `const p = Promise.reject(new Error('x')); await null; await null; p.catch(() => console.log('caught')); setTimeout(() => console.log('goes on'), 10);`,
  'a listener for rejections': `process.on('unhandledRejection', (e, p) => console.log('heard', e.message, p instanceof Promise)); Promise.reject(new Error('no')); setTimeout(() => console.log('goes on'), 10);`,
  'an error in a timer': `setTimeout(() => { throw new TypeError('no'); }, 5); setTimeout(() => console.log('never'), 10);`,
  'a listener for errors': `process.on('uncaughtException', (e, origin) => console.log('heard', e.message, origin)); setTimeout(() => { throw new TypeError('one'); }, 5); setTimeout(() => { Promise.reject(new Error('two')); }, 7); setTimeout(() => console.log('goes on'), 10);`,
  'an emitter without a listener for its error': `import { EventEmitter } from 'node:events'; setTimeout(() => new EventEmitter().emit('error', new Error('no')), 1); setTimeout(() => console.log('never'), 10);`,
  'process.exit()': `setTimeout(() => { process.exitCode = 3; process.exit(); console.log('never'); }, 5); setTimeout(() => console.log('never'), 10);`,
  'process.exit(0)': `setTimeout(() => process.exit(0), 5); setTimeout(() => console.log('never'), 10);`,
  'a timer that nobody waits for': `setTimeout(() => console.log('never'), 10).unref(); console.log('done');`,
};
for (const [name, code] of Object.entries(ENDS)) {
  test(`as in Node: ${name}`, async () => {
    const program = `process.on('exit', (code) => console.log('exit', code));\n${code}`;
    const [ours] = await run({ app: program }, '');
    const { stdout, status } = spawnSync(process.execPath, ['--input-type=module', '-e', program], { encoding: 'utf8' });
    // A process that failed starts again after a second, and then it says the same once more.
    const life = ours.steps.slice(0, ours.steps.findIndex((s) => s.kind === 'boot') + 1 || undefined);
    const said = texts({ steps: life }, 'app', 'log');
    const hasEnded = life.some((s) => s.kind === 'exit');
    if (!hasEnded) said.push('exit 0');
    assert.deepEqual(said, stdout.trimEnd().split('\n'));
    assert.equal(ours.steps.some((s) => s.kind === 'boot'), status !== 0);
  });
}
