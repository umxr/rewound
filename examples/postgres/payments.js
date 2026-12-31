// A payment provider. It sends an event until the shop says that it has it.
import { always, atEnd } from 'rewound';
import pg from 'pg';

const event = { id: 'evt_1', account: 'ada', amount: 100 };
let isDone = false;

const deliver = async (attempt) => {
  try {
    const response = await fetch('http://shop/webhook', { method: 'POST', body: JSON.stringify(event), signal: AbortSignal.timeout(5_000) });
    if (response.ok) { isDone = true; return; }
  } catch {}
  if (attempt < 8) setTimeout(deliver, 500 * 2 ** attempt, attempt + 1);
};
void deliver(1);

// What counts is what the database says in the end.
atEnd(async () => {
  const db = new pg.Client({ host: 'db', user: 'auditor' });
  await db.connect();
  const { rows: [ada] } = await db.query("select balance from accounts where id = 'ada'");
  await db.end();
  always(ada.balance <= event.amount, `one payment of ${event.amount} was added ${ada.balance / event.amount} times`);
  always(ada.balance > 0 || !isDone, 'the shop said ok, but the money is not there');
});
