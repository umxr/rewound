// A webhook handler as many shops have it. It is an ordinary web-standard module: Bun, Deno and Node (with `srvx`) serve it too.
import { readFile, writeFile } from 'node:fs/promises';

const load = async () => JSON.parse(await readFile('handled.json', 'utf8').catch(() => '[]'));

export default {
  async fetch(request) {
    const event = await request.json();

    // The payment provider sends an event again if it is not sure that we have it.
    const handled = await load();
    if (handled.includes(event.id)) return new Response('already handled');

    const shipped = await fetch('http://warehouse/ship', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ order: event.order }),
    });
    if (!shipped.ok) return new Response('warehouse is down', { status: 503 });

    handled.push(event.id);
    await writeFile('handled.json', JSON.stringify(handled));
    return new Response('ok');
  },
};
