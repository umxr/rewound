// The simulated PostgreSQL against what a real one said (test/postgres/real.json), and as a part of a world.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { World } from '../web/rewound.mjs';
import { serve } from './postgres-server.mjs';
import { run } from './postgres/compare.mjs';
import { clean, play, schedules } from './postgres/schedules.mjs';

const root = new URL('..', import.meta.url), example = new URL('examples/postgres/', root);
const pg = createRequire(example)('pg');
const real = JSON.parse(readFileSync(new URL('postgres/real.json', import.meta.url), 'utf8'));

// What the simulated one leaves out: where in the SQL an error is, some hints, and two details. Everything else has to be the same.
const NOT_THERE = { "select '{bad'::jsonb": ['detail'], "select '{1,2'::int[]": ['detail'], 'select (p).name from people p where id = 1': ['columns'] };
const known = ({ position, hint, ...rest }) => {
  for (const key of NOT_THERE[rest.sql] ?? []) delete rest[key];
  // `varchar` or `varchar(3)`, for a column of a view that has three letters at most.
  if (rest.columns) rest.columns = rest.columns.replace('is_nullable:1043:7', 'is_nullable:1043:-1');
  return rest;
};
for (const params of [false, true]) {
  test(`${real.cases.length} statements have the answers of a real PostgreSQL, ${params ? 'as prepared statements' : 'as simple queries'}`, { concurrency: true }, async () => {
    const server = await serve();
    try { (await run(pg, { host: '127.0.0.1', port: server.port }, { params })).forEach((ours, i) => assert.deepEqual(known(ours), known(real.cases[i]))); } finally { server.stop(); }
  });
}
test(`${schedules.length} schedules of several connections end as in a real PostgreSQL`, async () => {
  assert.equal(schedules.length, real.schedules.length);
  const parts = 6;
  await Promise.all([...Array(parts).keys()].map(async (part) => {
    const server = await serve();
    try {
      for (const { name, log } of await play(pg, { host: '127.0.0.1', port: server.port }, (_, i) => i % parts === part)) assert.deepEqual(clean(log), real.schedules.find((s) => s.name === name).log, name);
    } finally { server.stop(); }
  }));
});

// In a world.
const module = await WebAssembly.compile(readFileSync(new URL('build/rewound.wasm', root)));
const exec = promisify(execFile);
const command = async (...args) => (await exec(new URL('build/rewound', root).pathname, args, { cwd: root.pathname, maxBuffer: 1e8 }).catch((e) => { if (e.stdout) return e; throw e; })).stdout;
const packages = readdirSync(new URL('node_modules', example), { recursive: true }).filter((p) => /\.(js|mjs|cjs|json)$/.test(p) && !p.startsWith('.')).map((p) => ({ path: `/node_modules/${p}`, text: readFileSync(new URL(`node_modules/${p}`, example), 'utf8') }));
const load = (file) => {
  const world = JSON.parse(readFileSync(new URL(file, example), 'utf8'));
  return { name: world.name, faults: 3, until_ms: 600_000, files: packages, nodes: world.nodes.map((n) => ({ name: n.name, crashes: !!n.crashes, postgres: !!n.postgres, code: readFileSync(new URL(n.file, example), 'utf8') })) };
};
const PAID_TWICE = 'one payment of 100 was added 2 times';

test('a world with a database runs the same natively and in WebAssembly', async () => {
  const world = await World.open(module, load('world.json'));
  const lists = ['', 'slow:db>shop.3=3', 'lose:shop>db.2=1', 'lose:db>shop.6=1', 'crash:db.4=1', 'crash:db.6=1,lose:shop>payments.1=1', 'crash:shop.5=2', 'slow:shop>db.6=3,crash:db.2=1'];
  const natives = await Promise.all(lists.map((faults) => command('replay', 'examples/postgres/world.json', faults, '--json')));
  lists.forEach((faults, i) => assert.equal(world.replay(faults), natives[i].trimEnd(), faults));
  world.close();
});

test('a transaction does not help against a second one, and both repairs do', async () => {
  const [found, ...repairs] = await Promise.all(['world.json', 'world-lock.json', 'world-serializable.json'].map((file) => command('find', `examples/postgres/${file}`, '2000')));
  assert.match(found, new RegExp(`^Broken: ${PAID_TWICE}\n.*and 1 after`));
  for (const text of repairs) assert.match(text, /^Nothing broke in 2000 worlds/);
});

test('what was committed stays, and what was not goes away', async () => {
  const world = await World.open(module, load('world.json'));
  const tables = (faults) => { const { broken, disks, steps } = JSON.parse(world.replay(faults)); assert.equal(broken, null, faults); return { steps, last: disks.filter((d) => d.node === 'db').at(-1).files }; };
  // The database dies after the insert, and after the commit, before anybody hears of it.
  for (const n of [4, 6]) {
    const { steps, last } = tables(`crash:db.${n}=1`);
    assert.ok(steps.some((s) => s.node === 'db' && s.kind === 'crash'));
    assert.deepEqual(last, [{ name: 'accounts', text: 'id | balance\nada | 100' }, { name: 'payments', text: 'event | account | amount\nevt_1 | ada | 100' }]);
  }
  // Nobody knows whether a commit whose answer is lost has happened. Here it has.
  const lost = tables('lose:db>shop.6=1').steps;
  assert.ok(lost.some((s) => s.kind === 'lost' && s.text === 'the answer COMMIT gets lost'));
  world.close();
});

test('programs, connections and errors', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rewound-'));
  const say = async (code, sql = 'create table t (n int)', faults = '') => {
    writeFileSync(join(dir, 'schema.sql'), sql);
    const files = packages, world = await World.open(module, { name: 'test', faults: 3, until_ms: 60_000, files, nodes: [{ name: 'app', code: `import pg from 'pg';\n${code}`, crashes: false }, { name: 'db', code: sql, crashes: true, postgres: true }] });
    try { const { broken, steps } = JSON.parse(world.replay(faults)); return broken ? [broken] : steps.filter((s) => s.kind === 'log').map((s) => s.text); } finally { world.close(); }
  };
  try {
    // `ssl` gets a yes, the clock is that of the world, and `fetch` gets nothing.
    assert.deepEqual(await say(`const c = new pg.Client({ host: 'db', ssl: { rejectUnauthorized: false } }); await c.connect();
      console.log((await c.query('select now() as t, $1::jsonb as j', [{ a: [1] }])).rows[0]); await c.end();
      await fetch('http://db/').catch((e) => console.log(e.cause.code));`), ['{"t":"2026-01-01T00:00:00.015Z","j":{"a":[1]}}', 'ECONNRESET']);
    assert.deepEqual(await say(`const c = new pg.Client('postgres://db/app'); await c.connect();
      await c.query('select nosuch from t').catch((e) => console.log(e.code, e.message)); await c.end(); console.log('bye');`), ['42703 column "nosuch" does not exist', 'bye']);
    // A database that is down refuses, and is there again a second later.
    assert.deepEqual(await say(`const go = async () => { const c = new pg.Client({ host: 'db' }); c.on('error', () => {}); await c.connect(); await c.query('insert into t values (1)'); console.log((await c.query('select count(*) from t')).rows[0].count); await c.end(); };
      const more = () => go().catch((e) => { console.log(e.code ?? e.message); setTimeout(more, 500); }); more();`, undefined, 'crash:db.2=1'), ['ECONNRESET', 'ECONNREFUSED', '2']);
    // Two that wait for each other: after a second one of them fails.
    assert.deepEqual(await say(`const [a, b] = [1, 2].map(() => new pg.Client({ host: 'db' })); await Promise.all([a.connect(), b.connect()]);
      for (const c of [a, b]) await c.query('begin'); await a.query('update t set n = 1 where n = 1'); await b.query('update t set n = 2 where n = 2');
      const all = await Promise.allSettled([a.query('update t set n = 1 where n = 2'), b.query('update t set n = 2 where n = 1')]);
      console.log(...all.map((r) => r.reason?.code ?? 'ok'), Date.now() - Date.UTC(2026, 0)); await a.end(); await b.end();`, 'create table t (n int); insert into t values (1), (2)'), ['40P01 ok 1060']);
    await assert.rejects(say('', 'create table t (n nosuch)'), /does not start/);
  } finally { rmSync(dir, { recursive: true }); }
});
