// The first repair that comes to mind: write the event down before the order ships. A crash in between now loses the order.
import { readFile, writeFile } from 'node:fs/promises';

const load = async () => JSON.parse(await readFile('handled.json', 'utf8').catch(() => '[]'));

export default {
  async fetch(request) {
    const event = await request.json();
    const handled = await load();
    if (handled.includes(event.id)) return new Response('already handled');

    handled.push(event.id);
    await writeFile('handled.json', JSON.stringify(handled));

    const shipped = await fetch('http://warehouse/ship', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ order: event.order }),
    });
    if (!shipped.ok) return new Response('warehouse is down', { status: 503 });
    return new Response('ok');
  },
};
