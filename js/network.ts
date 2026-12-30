// What `node:net`, `node:tls` and `node:http` have from their host. In a world that is js/net.ts.
import { Buffer } from "node:buffer";
import { nextTick } from "node:internal/next_tick";
import { clearTimeout, setImmediate, setTimeout } from "node:timers";

const { net } = (globalThis as any)[Symbol.for("rewound")];
export const host: Record<string, unknown> = {
  ...net,
  cwd: () => "/",
  bufferPrototype: Buffer.prototype,
  bytesOf: (text: string) => Buffer.from(text),
  random: Math.random,
  nextTick,
  later: setImmediate,
  startTimer: (run: () => void, ms: number) => setTimeout(run, ms).unref(),
  startWait: setTimeout,
  stopTimer: clearTimeout,
  readText: () => "",
};
