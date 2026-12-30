// What a program in the world sees, beside the web's own names: `fetch` that crosses the simulated network, `node:fs/promises` on
// a simulated disk, the module `rewound`, and packages. engine.blood calls `_entry`, and `__rewound` asks the world.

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
const _files: Record<string, unknown> = {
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

// For js/fs*.ts and for the package `rewound`, see drive.blood.
Object.defineProperty(globalThis, Symbol.for("rewound"), { value: { files: _files, ..._rewound } });

/// Node's loader: it finds a file as Node does, and asks engine.blood for its text.
const _loader = __ps_lib("command/load") as {
  setMainPath: (path: string) => void; fileModule: (path: string, query: string, isJson: boolean) => ModuleRecord; builtinExports: (name: string) => any;
  pushCondition: (name: string) => void;
};
// Many packages have a build that uses `fetch` in place of Node's sockets. There are no sockets here.
for (const name of ["workerd", "worker"]) _loader.pushCondition(name);
let _program: any, _process: any;

const _why = (e: unknown): string => e instanceof Error ? `${e.name}: ${e.message}` : String(e);

// The loader makes URLs of paths, for which `url` needs the current directory from `path`.
for (const name of ["path", "url"]) _loader.builtinExports(name);
const { setImmediate: _setImmediate, clearImmediate: _clearImmediate } = _loader.builtinExports("timers");
_process = _loader.builtinExports("process");
_defineGlobals({
  console, navigator: _navigator, Request: _Request, Response: _Response, fetch: _simFetch,
  process: _process, global: globalThis, setImmediate: _setImmediate, clearImmediate: _clearImmediate,
});
/// Each answers with a promise, because everything that waits for one then runs before the world goes on.
const _entry = {
  boot: async (name: string, file: string, env: Record<string, string>) => {
    void (async () => {
      Object.assign(_process.env, env);
      _loader.setMainPath(file);
      const main = _loader.fileModule(file, "", false);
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
      const response = await handler(new _Request(url, { method, headers, body: method === "GET" || method === "HEAD" ? undefined : body }), _process.env, { waitUntil: () => {}, passThroughOnException: () => {} });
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
