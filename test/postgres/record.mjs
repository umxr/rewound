// Asks a real PostgreSQL 19 on this machine and keeps what it says in real.json: node test/postgres/record.mjs PORT
// It empties the database `postgres` there, so give it a server that is only for this.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { run } from './compare.mjs';
import { clean, play } from './schedules.mjs';

const pg = createRequire(new URL('../../examples/postgres/', import.meta.url))('pg');
const at = { host: '127.0.0.1', port: Number(process.argv[2]) };
const cases = await run(pg, at);
const schedules = (await play(pg, at)).map(({ name, log }) => ({ name, log: clean(log) }));
writeFileSync(new URL('real.json', import.meta.url), `{"cases":[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n],"schedules":[\n${schedules.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`);
