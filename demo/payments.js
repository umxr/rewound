// The payment provider. It sends one event until somebody confirms it, as Stripe and Shopify do.
const event = { id: 'evt_1', type: 'payment.succeeded', order: 'order 1' };

const deliver = async (attempt) => {
  try {
    const response = await fetch('http://shop/webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) return;
  } catch {}
  if (attempt < 8) setTimeout(deliver, 1000 * 2 ** attempt, attempt + 1);
};
void deliver(1);
