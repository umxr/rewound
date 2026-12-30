// As much of api.stripe.com as the shop needs. Like the real one, it answers a known idempotency key with what it said before.
import { always, atEnd } from 'rewound';

const charges = [];
const answers = new Map();
export default {
  async fetch(request) {
    const key = request.headers.get('idempotency-key');
    if (key && answers.has(key)) return Response.json(answers.get(key));
    const form = new URLSearchParams(await request.text());
    const intent = { id: `pi_${charges.length + 1}`, object: 'payment_intent', status: 'succeeded', amount: Number(form.get('amount')), customer: form.get('customer') };
    charges.push(intent);
    if (key) answers.set(key, intent);
    always(charges.length === 1, `customer charged ${charges.length} times`);
    return Response.json(intent);
  },
};
atEnd(() => always(charges.length > 0, 'customer never charged'));
