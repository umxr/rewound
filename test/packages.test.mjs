// Programs with packages: found on a disk by the command, and got from npm by the page. No test here uses the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { World } from '../web/rewound.mjs';
import { choose, imported, packagesFor, satisfies } from '../web/packages.mjs';

const root = new URL('..', import.meta.url);
const module = await WebAssembly.compile(readFileSync(new URL('build/rewound.wasm', root)));

const PROGRAM = `
import modern, { from } from 'modern';
import { named } from '@scope/old';
import { deep } from 'modern/deep';
import { join } from 'node:path';
import data from 'modern/data.json' with { type: 'json' };
console.log(modern, from, named, deep, join('a', 'b'), data.n);
export default { fetch() {} };`;
const PACKAGES = {
  'node_modules/modern/package.json': JSON.stringify({ name: 'modern', version: '2.0.0', type: 'module', exports: { '.': { worker: './worker.js', node: './node.js', default: './worker.js' }, './deep': './lib/deep.js', './data.json': './data.json' }, dependencies: { '@scope/old': '^1.0.0' } }),
  'node_modules/modern/worker.js': "export default 'worker'; export const from = '';",
  'node_modules/modern/node.js': "import 'node:net'; export { named as from } from '@scope/old'; export default 'node';",
  'node_modules/modern/lib/deep.js': "export const deep = 'deep';",
  'node_modules/modern/data.json': '{"n":7}',
  'node_modules/modern/node_modules/@scope/old/package.json': JSON.stringify({ name: '@scope/old', version: '1.5.0', main: 'main' }),
  'node_modules/modern/node_modules/@scope/old/main.js': "exports.named = 'old one';",
  'node_modules/@scope/old/package.json': JSON.stringify({ name: '@scope/old', version: '2.0.0', main: './lib' }),
  'node_modules/@scope/old/lib/index.js': "module.exports = { named: require('../value').value };",
  'node_modules/@scope/old/value.js': "exports.value = 'old two';",
};
const SAID = 'node old one old two deep a/b 7';

const folder = (files, links = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'rewound-'));
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  for (const [path, to] of Object.entries(links)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); symlinkSync(to, join(dir, path)); }
  return dir;
};
const run = (dir) => {
  try { return execFileSync(new URL('build/rewound', root).pathname, ['replay', join(dir, 'world.json'), '', '--json'], { encoding: 'utf8' }).trimEnd(); } finally { rmSync(dir, { recursive: true }); }
};
const logs = (run) => { const { broken, steps } = JSON.parse(run); assert.equal(broken, null); return steps.filter((s) => s.kind === 'log').map((s) => s.text); };
const WORLD = (file) => JSON.stringify({ name: 'test', nodes: [{ name: 'app', file, env: { KEY: 'from the world' } }] });

test('packages: ESM, CommonJS, conditions, subpaths, JSON and two versions of one', async () => {
  const native = run(folder({ ...PACKAGES, 'world.json': WORLD('app.js'), 'app.js': PROGRAM, 'package.json': '{"type":"module"}' }));
  assert.deepEqual(logs(native), [SAID]);
  const files = Object.entries(PACKAGES).map(([path, text]) => ({ path: `/${path}`, text }));
  const world = await World.open(module, { name: 'test', faults: 3, until_ms: 600_000, files, nodes: [{ name: 'app', code: PROGRAM, crashes: false }] });
  assert.equal(world.replay(''), native);
  world.close();
});

test('other files, TypeScript, links and the environment', () => {
  const dir = folder({
    'app/world.json': WORLD('src/app.ts'),
    'app/package.json': '{"type":"module"}',
    'app/src/app.ts': "import { twice } from './math.ts'; import { linked } from 'linked'; const n: number = 4; console.log(twice(n), linked, process.env.KEY); export default { fetch(r: Request) {} };",
    'app/src/math.ts': 'export const twice = (n: number): number => 2 * n;',
    'store/linked/package.json': '{"name":"linked","main":"index.js","dependencies":{"beside":"1"}}',
    'store/linked/index.js': "exports.linked = require('beside').beside;",
    'store/node_modules/beside/package.json': '{"name":"beside"}',
    'store/node_modules/beside/index.js': "exports.beside = 'beside it';",
  }, { 'app/node_modules/linked': '../../store/linked' });
  try {
    const out = execFileSync(new URL('build/rewound', root).pathname, ['replay', join(dir, 'app/world.json'), '', '--json'], { encoding: 'utf8' });
    assert.deepEqual(logs(out), ['8 beside it from the world']);
  } finally { rmSync(dir, { recursive: true }); }
});

test('a package that is not there is named', () => {
  const out = JSON.parse(run(folder({ 'world.json': WORLD('app.js'), 'package.json': '{"type":"module"}', 'app.js': "import 'nowhere'" })));
  assert.match(out.broken, /app does not start: .*nowhere/);
});

test('ranges are read as npm reads them', () => {
  const yes = [['1.2.3', '^1.2.0'], ['1.9.0', '^1'], ['0.2.9', '^0.2.3'], ['0.0.3', '^0.0.3'], ['1.2.9', '~1.2.3'], ['1.9.0', '~1'], ['1.2.3', '1.2.x'], ['1.2.3', '1.2.3'], ['3.0.0', '*'], ['3.0.0', ''], ['1.5.0', '>=1.2 <2'], ['1.5.0', '1.0.0 - 1.9.9'], ['4.0.1', '^3.25.0 || ^4.0.0'], ['2.0.0', '> 1.9'], ['1.2.9', '<=1.2'], ['2.0.0-rc.1', '2.0.0-rc.1']];
  const no = [['2.0.0', '^1.2.0'], ['0.3.0', '^0.2.3'], ['0.0.4', '^0.0.3'], ['1.3.0', '~1.2.3'], ['1.3.0', '1.2.x'], ['1.9.5', '>1.9'], ['1.3.0', '<=1.2'], ['2.0.0', '1.0.0 - 1.9.9'], ['2.0.0-rc.1', '^2.0.0'], ['1.0.0', 'github:a/b']];
  for (const [v, r] of yes) assert.ok(satisfies(v, r), `${v} in ${r}`);
  for (const [v, r] of no) assert.ok(!satisfies(v, r), `${v} not in ${r}`);
  const about = { 'dist-tags': { latest: '2.1.0', next: '3.0.0-rc.1' }, versions: { '1.0.0': {}, '1.10.0': {}, '1.9.0': {}, '2.1.0': {}, '2.2.0': {}, '3.0.0-rc.1': {} } };
  assert.deepEqual(['latest', 'next', '^1', '^2', '*', '^9'].map((r) => choose(about, r)), ['2.1.0', '3.0.0-rc.1', '1.10.0', '2.1.0', '2.1.0', undefined]);
});

test('imports are found, and those of Node are not packages', () => {
  assert.deepEqual(imported(`import a from 'a'; import { b } from "@s/b/deep"; import 'c'; const d = require('d'); await import('e/f'); import fs from 'fs'; import p from 'node:path'; import './near.js'; import { always } from 'rewound'; const from = 'nothing';`), ['@s/b', 'a', 'c', 'd', 'e']);
});

/// A tar archive as npm makes one. A name over 100 bytes goes into a record of its own.
const tarball = (files) => {
  const entry = (name, body, kind = '0') => {
    const head = Buffer.alloc(512);
    head.write(name.slice(0, 100)); head.write(body.length.toString(8).padStart(11, '0'), 124); head.write(kind, 156); head.write('ustar', 257);
    return [head, body, Buffer.alloc((512 - body.length % 512) % 512)];
  };
  const parts = Object.entries(files).flatMap(([name, text]) => {
    const path = `package/${name}`, long = ` path=${path}\n`;
    const length = [...Array(9).keys()].map((n) => long.length + n).find((n) => n === long.length + String(n).length);
    return [...(path.length > 100 ? entry('PaxHeader', Buffer.from(`${length}${long}`), 'x') : []), ...entry(path, Buffer.from(text))];
  });
  return gzipSync(Buffer.concat([...parts, Buffer.alloc(1024)]));
};

test('the page gets the same files from npm, and again from its list of versions', async () => {
  const pick = (from) => Object.fromEntries(Object.entries(PACKAGES).filter(([p]) => p.startsWith(from) && !p.slice(from.length).startsWith('node_modules/')).map(([p, t]) => [p.slice(from.length), t]));
  const long = `lib/${'long'.repeat(30)}.js`;
  const registry = {
    modern: { '2.0.0': { files: { ...pick('node_modules/modern/'), [long]: '1', 'readme.md': 'no code' }, dependencies: { '@scope/old': '^1.0.0' } } },
    '@scope/old': { '1.5.0': { files: pick('node_modules/modern/node_modules/@scope/old/') }, '2.0.0': { files: pick('node_modules/@scope/old/') } },
  };
  const asked = [], real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const path = url.replace('https://registry.npmjs.org/', '');
    asked.push(path);
    const file = /^(.+)\/-\/.+-(\d+\.\d+\.\d+)\.tgz$/.exec(path);
    if (file) return new Response(tarball(registry[file[1]][file[2]].files));
    const versions = registry[decodeURIComponent(path)];
    return versions ? Response.json({ 'dist-tags': { latest: Object.keys(versions).at(-1) }, versions }) : new Response('', { status: 404 });
  };
  try {
    const { files, lock } = await packagesFor(PROGRAM);
    assert.equal(lock, '@scope/old@2.0.0,modern/@scope/old@1.5.0,modern@2.0.0');
    assert.ok(files.some((f) => f.path === `/node_modules/modern/${long}`));
    assert.ok(!files.some((f) => f.path.endsWith('.md')));
    const world = await World.open(module, { name: 'test', faults: 3, until_ms: 600_000, files, nodes: [{ name: 'app', code: PROGRAM, crashes: false }] });
    assert.deepEqual(logs(world.replay('')), [SAID]);
    world.close();
    asked.length = 0;
    assert.deepEqual(await packagesFor(PROGRAM, lock), { files, lock });
    assert.deepEqual(asked, []);
    await assert.rejects(packagesFor("import 'nowhere'"), /npm has no package nowhere/);
    assert.deepEqual(await packagesFor('export default {}', lock), { files: [], lock: '' });
  } finally { globalThis.fetch = real; }
});
