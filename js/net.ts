// The network under `node:net`, `node:tls` and `node:http`, which are Bless's own. It answers the system calls that they make. A connection
// to another machine ends in `_serve`, which speaks HTTP and hands whole requests to the world: messages get lost there, and not packets.
// One to a database ends in the world itself, which gets the bytes (database.blood).

type Address = [ip: string, port: number, family: 4];
/// One end of a connection. `hasEnded` says that the other one sends no more.
/// `line` is its number in the world, if it is the far end of a connection to a database.
interface End { line: number; to: string; peer: End | undefined; fd: number; got: Uint8Array[]; hasEnded: boolean; fault: string; own: Address; other: Address; isSecure: boolean }
/// Where a server of the program listens. `waiting` are connections that it has not accepted yet.
interface Door { port: number; own: Address; waiting: number[] }
interface Watch { reads: boolean; writes: boolean; run: (readable: boolean, writable: boolean) => void; isQueued: boolean }

const _fds = new Map<number, End | Door>();
const _doors = new Map<number, Door & { fd: number }>();
const _watched = new Map<number, Watch>();
/// Every name has an address, given out in the order in which they are first asked for.
const _addresses = new Map<string, string>(), _names = new Map<string, string>();
let _lastFd = 100, _lastPort = 49151, _ownName = "";

const _isHere = (name: string): boolean => name === "localhost" || name === _ownName || name === "::1" || name === "::" || name === "0.0.0.0" || name.startsWith("127.");
const _lookup = (name: string): string => {
  if (/^[\d.]+$/.test(name) || name.includes(":")) return name;
  if (_isHere(name)) return "127.0.0.1";
  let ip = _addresses.get(name);
  if (!ip) { const n = _addresses.size + 2; ip = `10.0.${n >> 8}.${n & 255}`; _addresses.set(name, ip); _names.set(ip, name); }
  return ip;
};

/// Tells whoever waits for a descriptor, after what runs now, and again for as long as there is something to tell.
const _poke = (fd: number): void => {
  const watch = _watched.get(fd), what = _fds.get(fd);
  if (!watch || watch.isQueued || !what) return;
  const look = (): [boolean, boolean] => "waiting" in what ? [watch.reads && what.waiting.length > 0, false] : [watch.reads && (what.got.length > 0 || what.hasEnded || what.fault !== ""), watch.writes];
  if (!look().includes(true)) return;
  watch.isQueued = true;
  queueMicrotask(() => {
    watch.isQueued = false;
    if (_watched.get(fd) !== watch || _fds.get(fd) !== what) return;
    const [readable, writable] = look();
    if (!readable && !writable) return;
    try { watch.run(readable, writable); } catch (e) { _fatal(e, "uncaughtException"); }
    _poke(fd);
  });
};

const _open = (own: Address, other: Address): [End, End] => {
  const end = (own: Address, other: Address): End => ({ line: 0, to: "", peer: undefined, fd: ++_lastFd, got: [], hasEnded: false, fault: "", own, other, isSecure: false });
  const a = end(own, other), b = end(other, own);
  a.peer = b; b.peer = a;
  for (const one of [a, b]) _fds.set(one.fd, one);
  return [a, b];
};
const _nextPort = (): number => { _lastPort = _lastPort >= 65535 ? 49152 : _lastPort + 1; return _lastPort; };
/// The names of the databases in this world, and the lines to them.
const _databases = new Set<string>(), _lines = new Map<number, End>();
/// What a client of PostgreSQL sends first if it wants TLS. Nobody can listen in here, so it gets a yes, and nothing changes.
const _isTlsWish = (b: Uint8Array): boolean => b.length === 8 && b[0] === 0 && b[4] === 4 && b[5] === 210 && b[6] === 22 && b[7] === 47;
const _tell = (far: End, bytes: Uint8Array): void => {
  if (_isTlsWish(bytes)) { far.peer!.got.push(new Uint8Array([83])); _poke(far.peer!.fd); return; }
  __rewound("db", far.line, JSON.stringify([far.to, (Buffer.from(bytes) as any).toString("base64")]));
};
const _hangUp = (far: End): void => { if (_lines.delete(far.line)) __rewound("cut", far.line, "[]"); };
/// The database says something, or the line is gone: with a code for an error, and else as the other side closes it.
const _hear = (id: number, bytes: Uint8Array): void => { const near = _lines.get(id)?.peer; if (near) { near.got.push(bytes); _poke(near.fd); } };
const _loseLine = (id: number, code: string): void => {
  const near = _lines.get(id)?.peer;
  _lines.delete(id);
  if (!near) return;
  if (code) near.fault = code; else near.hasEnded = true;
  _poke(near.fd);
};
const _refused = (code: string): { code: string } => ({ code });

const _net = (_lent: Uint8Array | null, op: string, ...args: any[]): unknown => {
  if (op === "listen") {
    const [ip, asked] = args as [string, number];
    const port = asked || _nextPort();
    if (_doors.has(port)) return _refused("EADDRINUSE");
    const fd = ++_lastFd, door = { fd, port, own: [ip, port, 4] as Address, waiting: [] };
    _fds.set(fd, door); _doors.set(port, door);
    return fd;
  }
  if (op === "connect") {
    const [ip, port] = args as [string, number], name = _names.get(ip) ?? ip;
    const door = _doors.get(port);
    if (_isHere(name) && !door) return _refused("ECONNREFUSED");
    const [near, far] = _open([_isHere(name) ? "127.0.0.1" : "10.0.0.1", _nextPort(), 4], [ip, port, 4]);
    if (_isHere(name)) { door!.waiting.push(far.fd); _poke(door!.fd); }
    else if (_databases.has(name)) { far.line = ++_lastAsk; far.to = name; _lines.set(far.line, far); }
    else _serve(far, name, port);
    return near.fd;
  }
  if (op === "connectPath" || op === "listenPath" || op === "datagram") return _refused("EACCES");
  if (op === "identity") return 1;
  const one = _fds.get(args[0]);
  if (!one) return _refused("EBADF");
  if ("waiting" in one) return op === "accept" ? one.waiting.shift() ?? _refused("EAGAIN") : op === "address" ? one.own : null;
  switch (op) {
    case "address": return args[1] ? one.other : one.own;
    case "reset": if (one.peer) { if (one.peer.line) _hangUp(one.peer); one.peer.fault = "ECONNRESET"; } return null;
    // Nobody can listen in on this network, so there is nothing to hide.
    case "secure": case "secureServer": one.isSecure = true; return [Array.isArray(args[2]) && args[2].includes("http/1.1") ? "http/1.1" : ""];
    case "handshake": return [""];
    case "flushSecure": return false;
    case "readSecure": return _process_call(null, "read", args[0], 65536);
    case "writeSecure": case "closeSecure": return _process_call(_lent, op.slice(0, 5), args[0]);
  }
  return null;
};

/// Reading, writing and closing, which are the same for whatever has a descriptor.
const _process_call = (lent: Uint8Array | null, op: string, fd: number, most = 65536): unknown => {
  const one = _fds.get(fd);
  if (!one) return _refused("EBADF");
  if ("waiting" in one) { if (op === "close") { _doors.delete(one.port); _fds.delete(fd); for (const w of one.waiting) _process_call(null, "close", w); } return null; }
  const peer = one.peer;
  if (op === "read") {
    if (one.fault) return _refused(one.fault);
    const first = one.got[0];
    if (!first) return one.hasEnded ? new Uint8Array(0) : _refused("EAGAIN");
    if (first.length <= most) return one.got.shift();
    one.got[0] = first.subarray(most);
    return first.slice(0, most);
  }
  if (op === "write") {
    if (!peer) return _refused("EPIPE");
    if (peer.line) _tell(peer, lent!); else { peer.got.push(lent!.slice()); _poke(peer.fd); }
    return lent!.length;
  }
  if (op === "shutdown" || op === "close") {
    // A server of PostgreSQL closes its side when the client does.
    if (peer?.line) { _hangUp(peer); one.hasEnded = true; _poke(fd); }
    if (peer) { peer.hasEnded = true; if (op === "close") peer.peer = undefined; _poke(peer.fd); }
    if (op === "close") { one.peer = undefined; _fds.delete(fd); _watched.delete(fd); }
  }
  return null;
};

const _watch = (fd: number, reads: boolean, writes: boolean, _isAwaited: boolean, run: Watch["run"]): void => {
  _watched.set(fd, { reads, writes, run, isQueued: false });
  _poke(fd);
};

type Pairs = [string, string][];
/// Headers about one connection only. Of a request, the next connection writes the length and the host itself.
const _hops = new Set(["connection", "keep-alive", "transfer-encoding", "expect", "upgrade"]);
const _hopsAsked = new Set([..._hops, "content-length", "host"]);
const _pairs = (raw: string[], drops: Set<string>): Pairs => { const out: Pairs = []; for (let i = 0; i < raw.length; i += 2) if (!drops.has(raw[i]!.toLowerCase())) out.push([raw[i]!, raw[i + 1]!]); return out; };
const _gather = (message: any, done: (text: string) => void): void => {
  const parts: Uint8Array[] = [];
  message.on("data", (part: Uint8Array) => { parts.push(part); });
  message.on("end", () => { done(Buffer.concat(parts as never[]).toString()); });
};

let _gateway: any;
const _calls = new WeakMap<object, { far: End; name: string; port: number }>();
/// The other machine, as far as the program can tell.
const _serve = (far: End, name: string, port: number): void => {
  if (!_gateway) {
    _gateway = new (_loader.builtinExports("http").Server)({ requestTimeout: 0, headersTimeout: 0, keepAliveTimeout: 0 }, _forward);
    // It needs nobody to look after slow clients, which would take a timer.
    Object.defineProperty(_gateway, "_watch", { value: null, writable: true });
    // Else it would take itself for a server that is closing, and end each connection after one answer.
    Object.defineProperty(_gateway, "listening", { value: true });
    // What is no HTTP has no answer.
    _gateway.on("clientError", (_e: unknown, socket: any) => { socket.destroy(); });
  }
  const socket = new (_loader.builtinExports("net").Socket)({ fd: far.fd });
  _calls.set(socket, { far, name, port });
  socket.on("error", () => {});
  _gateway.emit("connection", socket);
};
const _forward = (request: any, response: any): void => {
  const { far, name, port } = _calls.get(request.socket)!;
  _gather(request, (body) => {
    const scheme = far.isSecure || far.peer?.isSecure ? "https" : "http";
    const at = port === (scheme === "https" ? 443 : 80) ? "" : `:${port}`;
    const sent = _ask("http", request.method, `${scheme}://${name}${at}${request.url}`, _pairs(request.rawHeaders, _hopsAsked), body), id = _lastAsk;
    const left = (): void => { if (_waiting.delete(id)) __rewound("leave", id, "[]"); };
    request.socket.once("close", left);
    sent.then(([status, headers, text]: [number, Pairs, string]) => {
      request.socket.removeListener("close", left);
      response.sendDate = false;
      response.writeHead(status, headers.filter(([n]) => !_hops.has(n.toLowerCase())).flat());
      response.end(text);
    }, (e: any) => {
      const near = far.peer, code = String(e?.cause?.code ?? "ECONNRESET");
      if (near) { near.fault = code === "ECONNTIMEOUT" ? "ETIMEDOUT" : code; _poke(near.fd); }
      request.socket.destroy();
    });
  });
};

/// The server of the program that a request is for: the one at its port, or else the only one.
const _doorFor = (url: URL): (Door & { fd: number }) | undefined => _doors.get(Number(url.port) || (url.protocol === "https:" ? 443 : 80)) ?? (_doors.size === 1 ? [..._doors.values()][0] : undefined);

/// Sends a request that came from the world to a server of the program, over a connection as anybody's.
const _knock = (door: Door & { fd: number }, method: string, url: URL, headers: Pairs, body: string): Promise<[number, Pairs, string]> => new Promise((resolve, reject) => {
  const [near, far] = _open(["10.0.0.1", _nextPort(), 4], ["10.0.0.1", door.port, 4]);
  door.waiting.push(far.fd);
  _poke(door.fd);
  const http = _loader.builtinExports("http"), Socket = _loader.builtinExports("net").Socket;
  const request = http.request({ createConnection: () => new Socket({ fd: near.fd }), method, path: url.pathname + url.search, setHost: false });
  request.setHeader("host", url.host);
  for (const [name, value] of headers) if (!_hopsAsked.has(name.toLowerCase())) request.setHeader(name, value);
  request.on("error", reject);
  request.on("response", (answer: any) => {
    answer.on("error", reject);
    _gather(answer, (text) => {
      const given = _pairs(answer.rawHeaders, _hops);
      // Bodies are text here, so one that was not has another length now.
      if (method !== "HEAD" && answer.statusCode !== 304) for (const pair of given) if (pair[0].toLowerCase() === "content-length") pair[1] = String(Buffer.byteLength(text));
      resolve([answer.statusCode, given, text]);
    });
  });
  if (body) request.setHeader("content-length", String(Buffer.byteLength(body)));
  request.end(body);
});
