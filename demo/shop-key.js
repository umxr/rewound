// The repair that holds: the warehouse gets the id of the event as an idempotency key, so a second request ships nothing.
export default {
  async fetch(request) {
    const event = await request.json();
    const shipped = await fetch('http://warehouse/ship', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': event.id },
      body: JSON.stringify({ order: event.order }),
    });
    if (!shipped.ok) return new Response('warehouse is down', { status: 503 });
    return new Response('ok');
  },
};
