// What a program in the world sees, beside the web's own names: `fetch` that crosses the simulated network, `node:fs/promises` on
// a simulated disk, and the module `rewound`. engine.blood calls `_entry`, and `__rewound` asks the world.

declare function __rewound(op: string, id: number, args: string): void;

const { Request: _Request, Response: _Response } = __ps_lib("fetch", undefined, {
  ReadableStream, Headers, URL, AbortSignal, isDisturbed: () => false, "JSON.parse": JSON.parse, "JSON.stringify": JSON.stringify,
  request: () => { throw new Error("no sockets here"); }, unpacked: () => { throw new Error("no sockets here"); },
}) as { Request: any; Response: any };

const _waiting = new Map<number, [(v: any) => void, (e: unknown) => void]>();
let _lastAsk = 0;
const _ask = (op: string, ...args: unknown[]): Promise<any> => new Promise((resolve, reject) => {
  _waiting.set(++_lastAsk, [resolve, reject]);
  __rewound(op, _lastAsk, JSON.stringify(args));
});

const _simFetch = async (input: unknown, init?: unknown): Promise<any> => {
  const request = new _Request(input, init);
  const signal = request.signal;
  if (signal?.aborted) throw signal.reason;
  const body = await request.text();
  const sent = _ask("http", request.method, request.url, [...request.headers], body);
  const id = _lastAsk;
  const answer = await (signal ? Promise.race([sent, new Promise((_, reject) => signal.addEventListener("abort", () => {
    if (_waiting.delete(id)) __rewound("leave", id, "[]");
    reject(signal.reason);
  }, { once: true }))]) : sent);
  const [status, headers, text] = answer as [number, [string, string][], string];
  return new _Response(status === 204 || status === 304 ? null : text, { status, headers });
};

const _text = (data: unknown): string => typeof data === "string" ? data : new TextDecoder().decode(data as Uint8Array);
const _encoding = (options: unknown): unknown => typeof options === "string" ? options : (options as any)?.encoding;
const _fs: Record<string, unknown> = {
  readFile: async (path: unknown, options?: unknown) => { const text = await _ask("read", String(path)); return _encoding(options) ? text : Buffer.from(text); },
  writeFile: async (path: unknown, data: unknown, options?: any) => { await _ask("write", String(path), _text(data), options?.flush === true); },
  appendFile: async (path: unknown, data: unknown, options?: any) => { await _ask("append", String(path), _text(data), options?.flush === true); },
  rename: async (from: unknown, to: unknown) => { await _ask("rename", String(from), String(to)); },
  unlink: async (path: unknown) => { await _ask("remove", String(path)); },
  readdir: async (path: unknown) => await _ask("list", String(path)),
  mkdir: async (path: unknown) => { await _ask("mkdir", String(path)); },
};

const _atEnd: (() => unknown)[] = [];
const _rewound: Record<string, unknown> = {
  always: (condition: unknown, message: string) => { if (!condition) __rewound("broken", 0, JSON.stringify([message])); },
  atEnd: (run: () => unknown) => { _atEnd.push(run); },
};

const _builtins: Record<string, Record<string, unknown>> = { "node:fs/promises": _fs, "fs/promises": _fs, rewound: _rewound };
let _program: any;

const _load = (from: string) => (name: string): ModuleRecord => {
  const names = _builtins[name];
  if (!names) throw Object.assign(new Error(`Cannot find module '${name}' imported from ${from}`), { code: "ERR_MODULE_NOT_FOUND" });
  return _madeModule(name, [...Object.keys(names), "default"], (set) => { for (const [key, value] of Object.entries(names)) set(key, value); set("default", names); });
};

const _why = (e: unknown): string => e instanceof Error ? `${e.name}: ${e.message}` : String(e);

_defineGlobals({ console, navigator: _navigator, Request: _Request, Response: _Response, fetch: _simFetch });
/// Each answers with a promise, because everything that waits for one then runs before the world goes on.
const _entry = {
  boot: async (name: string, code: string) => {
    void (async () => {
      const url = `file:///${name}.js`;
      const main = _sourceModule(url, code, url, { __proto__: null, url }, _dynamicImport(_load(url)), _load(url), () => {});
      _link(main);
      await _evaluate(main);
      _program = (_namespaceOf(main) as any).default;
      __rewound("ready", 0, "[]");
    })().catch((e) => { __rewound("broken", 0, JSON.stringify([`${name} does not start: ${_why(e)}`])); });
  },
  request: async (exchange: number, method: string, url: string, headers: [string, string][], body: string) => {
    void (async () => {
      const handler = _program?.fetch ? _program.fetch.bind(_program) : _program;
      if (typeof handler !== "function") throw new Error("no handler: export default { fetch(request) {} }");
      const response = await handler(new _Request(url, { method, headers, body: method === "GET" || method === "HEAD" ? undefined : body }));
      return [response.status, [...response.headers], await response.text()];
    })().catch((e) => { console.error(_why(e)); return [500, [], "Internal Server Error"]; })
      .then((answer) => { __rewound("reply", exchange, JSON.stringify(answer)); });
  },
  answer: async (id: number, isOk: boolean, value: any) => {
    const waiting = _waiting.get(id);
    if (!waiting) return;
    _waiting.delete(id);
    if (isOk) { waiting[0](value); return; }
    const [code, message] = value as [string, string];
    const cause = Object.assign(new Error(message), { code });
    waiting[1](code.startsWith("E") && !code.startsWith("ECONN") ? cause : Object.assign(new TypeError("fetch failed"), { cause }));
  },
  timer: async (id: number) => { try { _fireTimer({ id }); } catch (e) { reportError(e); } },
  end: async () => { for (const run of _atEnd) await run(); },
  settle: async () => { for (const [, reason] of (globalThis as any).__ps_rejections?.() ?? []) console.error(`Unhandled rejection: ${_why(reason)}`); },
};
