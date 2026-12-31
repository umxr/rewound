// What a program in the world sees, beside the web's own names: `fetch` and `node:http` that cross the simulated network (js/net.ts),
// `node:fs/promises` on a simulated disk, the module `rewound`, and packages. engine.blood calls `_entry`, and `__rewound` asks the world.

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

const _failed = (cause: Error): Error => Object.assign(new TypeError("fetch failed"), { cause });
const _simFetch = async (input: unknown, init?: unknown): Promise<any> => {
  const request = new _Request(input, init);
  const signal = request.signal;
  if (signal?.aborted) throw signal.reason;
  let { method, url } = request, headers: [string, string][] = [...request.headers], body = await request.text();
  for (let hops = 0; ; hops++) {
    const sent = _ask("http", method, url, headers, body);
    const id = _lastAsk;
    const answer = await (signal ? Promise.race([sent, new Promise((_, reject) => signal.addEventListener("abort", () => {
      if (_waiting.delete(id)) __rewound("leave", id, "[]");
      reject(signal.reason);
    }, { once: true }))]) : sent);
    const [status, given, text] = answer as [number, [string, string][], string];
    const to = [301, 302, 303, 307, 308].includes(status) && request.redirect !== "manual" ? given.find(([name]) => name.toLowerCase() === "location")?.[1] : undefined;
    if (to === undefined) {
      const response = new _Response([101, 204, 205, 304].includes(status) ? null : text, { status, headers: given });
      return Object.defineProperties(response, { url: { value: url.split("#")[0], configurable: true }, redirected: { value: hops > 0, configurable: true } });
    }
    if (request.redirect === "error") throw _failed(new Error("unexpected redirect"));
    if (hops === 20) throw _failed(new Error("redirect count exceeded"));
    // What the web's rules say of a request that is sent on.
    const next = new URL(to, url), drops = next.origin === new URL(url).origin ? [] : ["authorization", "proxy-authorization", "cookie", "host"];
    if ((status === 301 || status === 302) && method === "POST" || status === 303 && method !== "GET" && method !== "HEAD") {
      method = "GET"; body = "";
      drops.push("content-encoding", "content-language", "content-location", "content-type", "content-length");
    }
    headers = headers.filter(([name]) => !drops.includes(name.toLowerCase()));
    url = next.href;
  }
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
Object.defineProperty(globalThis, Symbol.for("rewound"), { value: { files: _files, net: { net: _net, process: _process_call, watch: _watch, unwatch: (fd: number) => { _watched.delete(fd); }, find: _lookup }, ..._rewound } });

/// Node's loader: it finds a file as Node does, and asks engine.blood for its text.
const _loader = __ps_lib("command/load") as {
  setMainPath: (path: string) => void; fileModule: (path: string, query: string, isJson: boolean) => ModuleRecord; builtinExports: (name: string) => any;
};
let _program: any, _process: any;

const _why = (e: unknown): string => e instanceof Error ? `${e.name}: ${e.message}` : String(e);

// The loader makes URLs of paths, for which `url` needs the current directory from `path`.
for (const name of ["path", "url"]) _loader.builtinExports(name);
const _timers = _loader.builtinExports("timers");
_process = _loader.builtinExports("process");
_defineGlobals({
  Buffer: _loader.builtinExports("buffer").Buffer,
  console, Request: _Request, Response: _Response, fetch: _simFetch,
  process: _process, global: globalThis,
  // Packages read this too, to see in which runtime they are.
  navigator: { userAgent: `Node.js/${_process.versions.node.split(".")[0]}`, language: "en-US", languages: ["en-US"], hardwareConcurrency: 1, platform: "linux" },
  ...Object.fromEntries(["setTimeout", "setInterval", "setImmediate", "clearTimeout", "clearInterval", "clearImmediate"].map((name) => [name, _timers[name]])),
});
// Packages look at these to know that they run in Node.
for (const [of, tag] of [[globalThis, "global"], [_process, "process"]]) Object.defineProperty(of, Symbol.toStringTag, { value: tag, configurable: true });
// The world does not go on for a timer that the program does not wait for either.
_timerHost.ref = (id, isAwaited) => { __rewound("ref", id, JSON.stringify([isAwaited])); };

let _isOver = false;
/// The process ends. What it asks for after that never leaves it.
const _exit = (code: unknown, why: string): void => {
  if (_isOver) return;
  _isOver = true;
  const number = Number(code ?? _process.exitCode ?? 0) & 255;
  try { _process.emit("exit", number); } catch {}
  __rewound("exit", 0, JSON.stringify([number, why]));
};
_process.exit = (code?: unknown): never => { _exit(code, `process.exit(${code ?? ""})`); throw new Error("The process has ended."); };
/// An error that nobody handled ends the process, unless the program listens for that.
const _fatal = (error: unknown, origin: string): void => {
  if (_isOver) return;
  try { if (_process.emit("uncaughtException", error, origin)) return; } catch (e) { error = e; }
  _exit(1, `${origin === "unhandledRejection" ? "nobody handled the rejection " : "nobody caught "}${_why(error)}`);
};

/// Each answers with a promise, because everything that waits for one then runs before the world goes on.
const _entry = {
  boot: async (name: string, file: string, env: Record<string, string>, databases: string[]) => {
    void (async () => {
      _ownName = name;
      for (const one of databases) _databases.add(one);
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
    const hangUp = (code: string): undefined => { __rewound("hangup", exchange, JSON.stringify([code])); };
    void (async () => {
      const at = new URL(url), door = _doorFor(at);
      // A server that closes the connection has given its answer.
      if (door) return _knock(door, method, at, headers, body).catch((e) => { if (String(e?.code).startsWith("ECONN")) return hangUp(e.code); throw e; });
      const handler = _program?.fetch ? _program.fetch.bind(_program) : _program;
      if (typeof handler !== "function") { return hangUp("ECONNREFUSED"); }
      const response = await handler(new _Request(url, { method, headers, body: method === "GET" || method === "HEAD" ? undefined : body }), _process.env, { waitUntil: () => {}, passThroughOnException: () => {} });
      return [response.status, [...response.headers], await response.text()];
    })().then((answer) => { if (answer) __rewound("reply", exchange, JSON.stringify(answer)); }, (e) => {
      // A handler that throws has not given one, so whoever runs it does.
      console.error(_why(e));
      __rewound("reply", exchange, JSON.stringify([500, [], "Internal Server Error"]));
    });
  },
  answer: async (id: number, isOk: boolean, value: any) => {
    const waiting = _waiting.get(id);
    if (!waiting) return;
    _waiting.delete(id);
    if (isOk) { waiting[0](value); return; }
    const [code, message] = value as [string, string];
    const cause = Object.assign(new Error(message), { code });
    // The other codes are those of the disk.
    waiting[1](code.startsWith("ECONN") || code === "ENOTFOUND" ? _failed(cause) : cause);
  },
  timer: async (id: number) => { try { _fireTimer({ id }); } catch (e) { _fatal(e, "uncaughtException"); } },
  told: async (line: number, bytes: string) => { _hear(line, new Uint8Array(Buffer.from(bytes, "base64") as never)); },
  cut: async (line: number, code: string) => { _loseLine(line, code); },
  end: async () => {
    void (async () => { for (const run of _atEnd) await run(); })().then(() => { __rewound("checked", 0, "[]"); }, (e) => { __rewound("broken", 0, JSON.stringify([`${_ownName}: ${_why(e)}`])); });
  },
  settle: async () => {
    for (const [promise, reason] of (globalThis as any).__ps_rejections()) {
      try { if (!_isOver && !_process.emit("unhandledRejection", reason, promise)) _fatal(reason, "unhandledRejection"); } catch (e) { _fatal(e, "uncaughtException"); }
    }
  },
};
