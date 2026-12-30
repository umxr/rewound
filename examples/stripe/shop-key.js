// The same shop, but the order decides the idempotency key, and not the attempt.
import { readFile, writeFile } from 'node:fs/promises';
import Stripe from 'stripe';
import { z } from 'zod';

const stripe = new Stripe(process.env.STRIPE_KEY);
const Order = z.object({ id: z.string(), customer: z.string(), amount: z.number().int().positive() });
const load = async () => JSON.parse(await readFile('paid.json', 'utf8').catch(() => '{}'));

export default {
  async fetch(request) {
    const order = Order.parse(await request.json());

    const paid = await load();
    if (paid[order.id]) return Response.json({ intent: paid[order.id] });

    const intent = await stripe.paymentIntents.create({
      amount: order.amount, currency: 'eur', customer: order.customer, confirm: true,
    }, { idempotencyKey: order.id });

    paid[order.id] = intent.id;
    await writeFile('paid.json', JSON.stringify(paid));
    return Response.json({ intent: intent.id });
  },
};
