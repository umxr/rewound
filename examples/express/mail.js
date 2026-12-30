// Sends emails, and keeps the list of subscribers.
import { always, atEnd } from 'rewound';

let sent = 0;
const subscribers = new Set();
export default {
  async fetch(request) {
    const { to, email } = await request.json();
    if (to) sent++; else subscribers.add(email);
    always(sent <= 1, `customer welcomed ${sent} times`);
    return Response.json({ ok: true });
  },
};
atEnd(() => always(subscribers.size === 1, 'customer never subscribed'));
