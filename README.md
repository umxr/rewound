# Rewound

A time machine for servers. [Watch an order ship twice](https://rewound-blood.vercel.app). It runs a webhook handler in a simulated world, breaks that world in many ways, and keeps the shortest way to the bug as a link.

```
$ rewound find demo/world.json
Broken: order 1 shipped twice
World 16 broke, 7 ms. Faults: 1, and 1 after 2 smaller tries.
...
0.011s    warehouse  answer   200 [shop]
0.016s    shop       got      200 [warehouse]
0.016s    shop       crash    the process dies
0.021s    payments   failed   the connection was reset [shop]
1.016s    shop       boot     starts again
2.021s    payments   send     POST /webhook [shop]
...
2.032s    warehouse  broken   order 1 shipped twice

Again: rewound replay demo/world.json 'crash:shop.3=1'
```

`crash:shop.3=1` is the whole bug: the third time that the shop is about to do something outside of its process, the process dies. The page in `dist/` takes the same text from its address, and shows the same run.

## How it works

- Every program runs in a fork of one JavaScript engine, [Bless](https://github.com/ryuzcorp/bless), which is written in [Blood](https://github.com/anomalyco/blood). The clock, random bytes, timers, `fetch` and `node:fs/promises` all come from the simulated world.
- A world has one queue of events and one clock. A run depends on the programs and the list of faults, and on nothing else. The WebAssembly build has no imports, so it has no way to find out the time or anything else.
- Faults: a process dies, a machine loses power (writes that nobody flushed may be lost, kept or cut in half), a message gets lost, a message is late.
- `find` tries worlds with up to three faults by chance. Then it takes faults away for as long as the world still breaks in the same way.
- Packages come from `node_modules`, or on the page from the npm registry. Bless's own copy of Node's module loader finds them. A program loads once, and each world gets a copy of it, unless it looked at the clock or at a random number while it loaded.
- To go back in time and change something, it runs the world again from the start with another list. It does not store snapshots: a run of the demo takes less than a millisecond, and one with `stripe` and `zod` takes about 1.5.

## Build

You need Blood 0.0.28, `wasm-ld` (LLVM), and Node 22 or later for the tests.

```
./scripts/build.sh
node --test test/*.test.mjs
./build/rewound find demo/world.json
python3 -m http.server -d dist
```

## Your own world

A world is a JSON file with programs, as `demo/world.json` is. A program is one JavaScript module with `export default { fetch(request) {} }`. The name of a program is its host name. A program can say what must never happen:

```js
import { always, atEnd } from 'rewound';
always(shipped.length <= 1, 'shipped twice');
atEnd(() => always(shipped.length > 0, 'never shipped'));
```

A program can import other files, TypeScript, and what `npm install` put into `node_modules`. `"env"` in the world file sets its environment. `examples/stripe` charges a card with the real `stripe` package, against a small stand-in for Stripe's servers:

```
$ npm install --prefix examples/stripe
$ rewound find examples/stripe/world.json
Broken: customer charged 2 times
World 5 broke, 12 ms. Faults: 3, and 1 after 3 smaller tries.
...
0.006s    shop       lost     POST /v1/payment_intents gets lost [api.stripe.com]
30.000s   queue      leave    stops waiting [shop]
32.000s   queue      send     POST /orders [shop]
...
80.006s   shop       leave    stops waiting [api.stripe.com]
80.506s   shop       send     POST /v1/payment_intents [api.stripe.com]
80.511s   api.stripe.com broken   customer charged 2 times
```

`stripe` waits 80 seconds before it tries again, and by then the queue has sent the order a second time. `shop-key.js` has the repair.

## What it cannot do

- This is a first demo. It runs modules with a web-standard `fetch` handler, and not any Node server: no `node:http`, no streamed bodies, no databases, no TCP. Bodies are text.
- Packages that need sockets, processes, threads or native code load, but fail when they use them. Packages with a build for workers get that one, which uses `fetch`. The command finds what a package declares in its `package.json`, and nothing else.
- A rejected promise that nobody handles does not end the process, as it does in Node.
- The page has two worlds, and only their shop can be changed. It installs the latest version of a package, and the link keeps that version. It leaves out optional dependencies.
- 10,000 worlds in which nothing broke are not a proof. The faults are chosen by chance.
- The engine is Bless and not V8. Code that depends on how V8 orders or times things can act in another way.
- A program that never stops blocks the command. The page ends it after ten seconds.

`test/node.test.mjs` runs the demo handler in real Node, with a real server and a real `kill -9`. It ships twice there as well.

MIT. See [THIRD-PARTY.md](THIRD-PARTY.md) for Bless.
