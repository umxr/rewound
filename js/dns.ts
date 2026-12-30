// `node:dns` of a world, in which every name has an address. Whether a machine is there shows when somebody connects to it.
import { nextTick } from "node:internal/next_tick";

const { find } = (globalThis as any)[Symbol.for("rewound")].net;
type Done = (error: Error | null, ...found: unknown[]) => void;
export const lookup = (name: string, options: any, done?: Done): void => {
  const tell = (done ?? options) as Done, address = find(String(name || "localhost"));
  if (typeof options === "object" && options?.all) nextTick(tell, null, [{ address, family: 4 }]); else nextTick(tell, null, address, 4);
};
export const resolve4 = (name: string, options: any, done?: Done): void => { nextTick((done ?? options) as Done, null, [find(name)]); };
export const resolve = (name: string, kind: any, done?: Done): void => { resolve4(name, undefined, done ?? kind); };
export const promises = {
  lookup: async (name: string, options?: any) => { const found = { address: find(name), family: 4 }; return options?.all ? [found] : found; },
  resolve4: async (name: string) => [find(name)],
  resolve: async (name: string) => [find(name)],
};
let _order = "verbatim";
export const setDefaultResultOrder = (order: string): void => { _order = order; };
export const getDefaultResultOrder = (): string => _order;
export const [ADDRCONFIG, V4MAPPED, ALL] = [1024, 2048, 256];
export default { lookup, resolve, resolve4, promises, setDefaultResultOrder, getDefaultResultOrder, ADDRCONFIG, V4MAPPED, ALL };
