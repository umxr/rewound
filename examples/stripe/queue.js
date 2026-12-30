// A queue that hands an order to the shop until the shop says that it has it.
const order = { id: 'order_1', customer: 'cus_1', amount: 4200 };

const deliver = async (attempt) => {
  try {
    const response = await fetch('http://shop/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) return;
  } catch {}
  if (attempt < 8) setTimeout(deliver, 1000 * 2 ** attempt, attempt + 1);
};
void deliver(1);
