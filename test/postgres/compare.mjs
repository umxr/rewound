// Runs the cases against a PostgreSQL and gives what a client sees of each.
import { readFileSync } from 'node:fs';
export const cases = readFileSync(new URL('cases.sql', import.meta.url), 'utf8').split(/\n\n+/).map(g => { const [name, ...sql] = g.trim().split('\n'); return { name: name.replace('-- ', ''), sql }; });
export async function run(pg, options, { params = false } = {}) {
  const out = [];
  for (const g of cases) {
    // The texts of the values, as they come from the server.
    const c = new pg.Client({ ...options, user: 'postgres', database: 'postgres', options: '-c timezone=UTC', types: { getTypeParser: () => v => v } });
    await c.connect();
    const notices = [];
    c.on('notice', n => notices.push(`${n.severity} ${n.code} ${n.message}`));
    await c.query('drop schema public cascade');
    await c.query('create schema public');
    notices.length = 0;
    for (const sql of g.sql) {
      let r;
      try { const q = await c.query({ text: sql, rowMode: 'array', ...(params ? { queryMode: 'extended' } : {}) }); r = { tag: q.command, count: q.rowCount, columns: q.fields.map(f => `${f.name}:${f.dataTypeID < 16384 ? f.dataTypeID : 'own'}:${f.dataTypeModifier}:${f.tableID >= 16384 ? f.columnID : '-'}`).join(' '), rows: q.rows }; }
      catch (e) { if (!e.code) throw e; r = { code: e.code, message: e.message, detail: e.detail, hint: e.hint, position: e.position, constraint: e.constraint, column: e.column, table: e.table }; }
      if (notices.length) r.notices = notices.splice(0);
      out.push({ group: g.name, sql, ...JSON.parse(JSON.stringify(r)) });
    }
    await c.end();
  }
  return out;
}
