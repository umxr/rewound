// The warehouse. It ships what it is told to ship, and it knows what must never happen.
import { always, atEnd } from 'rewound';

const shipped = [];
const parcels = new Map();
export default {
  async fetch(request) {
    const { order } = await request.json();
    const key = request.headers.get('idempotency-key');
    if (key && parcels.has(key)) return Response.json({ parcel: parcels.get(key) });
    shipped.push(order);
    if (key) parcels.set(key, shipped.length);
    always(shipped.filter((o) => o === order).length === 1, `${order} shipped twice`);
    return Response.json({ parcel: shipped.length });
  },
};
atEnd(() => always(shipped.length > 0, 'order 1 never shipped'));
