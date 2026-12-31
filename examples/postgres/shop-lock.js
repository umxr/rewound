// The same shop, but it locks the account before it looks. Whoever comes second waits, and then sees the payment.
import pg from 'pg';

const pool = new pg.Pool({ host: 'db', user: 'shop' });

export default {
  async fetch(request) {
    const event = await request.json();
    const db = await pool.connect();
    try {
      await db.query('begin');
      await db.query('select 1 from accounts where id = $1 for update', [event.account]);
      const seen = await db.query('select 1 from payments where event = $1', [event.id]);
      if (seen.rowCount === 0) {
        await db.query('insert into payments values ($1, $2, $3)', [event.id, event.account, event.amount]);
        await db.query('update accounts set balance = balance + $1 where id = $2', [event.amount, event.account]);
      }
      await db.query('commit');
      db.release();
      return new Response('ok');
    } catch (e) {
      // The connection can be in any state now, so nobody uses it again.
      db.release(e);
      return new Response(e.message, { status: 500 });
    }
  },
};
