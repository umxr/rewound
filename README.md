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
- To go back in time and change something, it runs the world again from the start with another list. It does not store snapshots: a run takes less than a millisecond.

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

## What it cannot do

- This is a first demo. It runs modules with a web-standard `fetch` handler, and not any Node server: no `node:http`, no packages from npm, no `import` of other files, no streamed bodies, no databases, no TCP. Bodies are text.
- The page has one scenario, and only its shop can be changed.
- 10,000 worlds in which nothing broke are not a proof. The faults are chosen by chance.
- The engine is Bless and not V8. Code that depends on how V8 orders or times things can act in another way.
- A program that never stops blocks the command. The page ends it after ten seconds.

`test/node.test.mjs` runs the demo handler in real Node, with a real server and a real `kill -9`. It ships twice there as well.

MIT. See [THIRD-PARTY.md](THIRD-PARTY.md) for Bless.
