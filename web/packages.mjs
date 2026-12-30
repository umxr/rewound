/// Gets the packages that a program imports from the npm registry. npm never changes a version once it is out, so a list of exact
/// versions, such as `ms@2.1.3,debug@4.4.3,debug/ms@2.0.0`, always means the same files.
const REGISTRY = 'https://registry.npmjs.org/';
const MOST_PACKAGES = 80, MOST_BYTES = 60e6;
const CODE = /\.(js|mjs|cjs|json)$/;
const NODE = new Set('assert async_hooks buffer child_process cluster console constants crypto dgram diagnostics_channel dns domain events fs http http2 https inspector module net os path perf_hooks process punycode querystring readline repl stream string_decoder sys timers tls trace_events tty url util v8 vm wasi worker_threads zlib rewound'.split(' '));

/// The packages that the text of a program names, without those that are here anyway.
export const imported = (code) => {
  const names = [...code.matchAll(/\b(?:from|import|require)\s*\(?\s*(['"])((?:@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*)(?:\/[^'"\n]*)?\1/gi)].map((m) => m[2]);
  return [...new Set(names)].filter((name) => !NODE.has(name)).sort();
};

const parse = (text) => { const m = /^[v=\s]*(\d+)\.(\d+)\.(\d+)(-[\w.-]+)?/.exec(text); return m && { n: [+m[1], +m[2], +m[3]], pre: m[4] ?? '' }; };
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/// Whether `version` is in `range`, which is written as in a package.json. A version such as `2.0.0-rc.1` is only in a range that names it.
export const satisfies = (version, range) => {
  const v = parse(version);
  if (!v) return false;
  return range.split('||').some((part) => {
    const text = part.trim().replace(/^(\S+)\s+-\s+(\S+)$/, '>=$1 <=$2').replace(/([<>=~^])\s+/g, '$1');
    if (v.pre) return text.replace(/^[=v]+/, '') === version;
    return text.split(/\s+/).every((one) => {
      const m = /^(>=|<=|>|<|\^|~>?|=)?v?(\d+|[xX*])?(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?/.exec(one);
      // Something else than numbers, such as the address of a repository.
      if (one && !m[0]) return false;
      const given = m.slice(2).map((n) => n === undefined || Number.isNaN(+n) ? undefined : +n);
      const size = given.indexOf(undefined) < 0 ? 3 : given.indexOf(undefined);
      const from = given.map((n, i) => i < size ? n : 0);
      // The first version that no longer has the same number at `at`.
      const after = (at) => at < 0 ? [Infinity, 0, 0] : from.map((n, i) => i < at ? n : i === at ? n + 1 : 0);
      switch (m[1]) {
        case '>=': return compare(v.n, from) >= 0;
        case '<': return compare(v.n, from) < 0;
        case '>': return size === 3 ? compare(v.n, from) > 0 : compare(v.n, after(size - 1)) >= 0;
        case '<=': return size === 3 ? compare(v.n, from) <= 0 : compare(v.n, after(size - 1)) < 0;
        case '^': { const first = from.findIndex((n, i) => n > 0 || i === size - 1); return compare(v.n, from) >= 0 && compare(v.n, after(first)) < 0; }
        case '~': case '~>': return compare(v.n, from) >= 0 && compare(v.n, after(Math.min(1, size - 1))) < 0;
        default: return compare(v.n, from) >= 0 && compare(v.n, after(size - 1)) < 0;
      }
    });
  });
};

/// The version that npm would take for `range`: the latest one if it fits, or else the highest that does.
export const choose = (about, range) => {
  const tags = about['dist-tags'] ?? {};
  if (tags[range]) return tags[range];
  if (tags.latest && satisfies(tags.latest, range)) return tags.latest;
  return Object.keys(about.versions).filter((v) => satisfies(v, range)).sort((a, b) => compare(parse(a).n, parse(b).n)).at(-1);
};

/// The files in a tar archive, without their first directory.
export const untar = (bytes) => {
  const text = new TextDecoder(), files = [];
  const field = (at, size) => { const raw = bytes.subarray(at, at + size), end = raw.indexOf(0); return text.decode(end < 0 ? raw : raw.subarray(0, end)); };
  let longName = '';
  for (let at = 0; at + 512 <= bytes.length && bytes[at] !== 0;) {
    const size = parseInt(field(at + 124, 12).trim() || '0', 8), kind = String.fromCharCode(bytes[at + 156]), body = bytes.subarray(at + 512, at + 512 + size);
    const prefix = field(at + 257, 5) === 'ustar' ? field(at + 345, 155) : '';
    const name = longName || (prefix ? `${prefix}/` : '') + field(at, 100);
    longName = '';
    if (kind === 'x') longName = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(text.decode(body))?.[1] ?? '';
    else if (kind === 'L') longName = text.decode(body).replace(/\0.*$/s, '');
    else if (kind === '0' || kind === '\0') files.push({ path: name.replace(/^(\.\/)?[^/]*\//, ''), body });
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
};

const get = async (path, name, headers = {}) => {
  const response = await fetch(REGISTRY + path, { headers }).catch(() => { throw new Error(`npm does not answer, so there is no package ${name}.`); });
  if (!response.ok) throw new Error(response.status === 404 ? `npm has no package ${name}.` : `npm answers ${response.status} for the package ${name}.`);
  return response;
};
const once = (make) => { const made = new Map(); return (key) => { if (!made.has(key)) made.set(key, make(key).catch((e) => { made.delete(key); throw e; })); return made.get(key); }; };
const about = once(async (name) => (await get(name.replace('/', '%2F'), name, { accept: 'application/vnd.npm.install-v1+json' })).json());
/// The code in one version of a package.
const contents = once(async (id) => {
  const cut = id.lastIndexOf('@'), name = id.slice(0, cut);
  const response = await get(`${name}/-/${name.split('/').at(-1)}-${id.slice(cut + 1)}.tgz`, id);
  const bytes = new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const text = new TextDecoder();
  return untar(bytes).filter((f) => CODE.test(f.path)).map((f) => ({ path: f.path, text: text.decode(f.body) }));
});

/// `a/b@1.0.0` is the package `b` for `a` alone. A name with a scope has a slash too.
const names = (place) => place.match(/@[^/]+\/[^/]+|[^/]+/g);
const folder = (place) => names(place).map((name) => `/node_modules/${name}`).join('');

/// Finds a version for each of `wanted` and for all that these need, where npm would put them. `held` are versions to keep.
const plan = async (wanted, held) => {
  const placed = new Map();
  let next = wanted.map((name) => ({ name, range: held.get(name) ?? 'latest', from: [] }));
  while (next.length) {
    const known = await Promise.all(next.map(async (n) => {
      const alias = /^npm:(@?[^@]+)@?(.*)$/.exec(n.range);
      if (alias) throw new Error(`${n.from.join(' > ')} gives the package ${alias[1]} another name, which this page cannot do.`);
      return about(n.name);
    }));
    const found = [];
    next.forEach(({ name, range, from }, i) => {
      // As Node looks for it: next to the package that asks, and then further up.
      for (let up = from.length; up >= 0; up--) {
        const there = placed.get([...from.slice(0, up), name].join('/'));
        if (there === undefined) continue;
        if (satisfies(there, range) || there === known[i]['dist-tags']?.[range]) return;
        break;
      }
      const version = choose(known[i], range || '*');
      if (!version) throw new Error(`npm has no version ${range} of ${name}.`);
      let up = 0;
      while (up < from.length && placed.has([...from.slice(0, up), name].join('/'))) up++;
      const at = [...from.slice(0, up), name];
      placed.set(at.join('/'), version);
      if (placed.size > MOST_PACKAGES) throw new Error(`That needs more than ${MOST_PACKAGES} packages, which is too much for this page.`);
      const { dependencies = {}, peerDependencies = {}, peerDependenciesMeta = {} } = known[i].versions[version];
      for (const [need, needed] of Object.entries({ ...Object.fromEntries(Object.entries(peerDependencies).filter(([n]) => !peerDependenciesMeta[n]?.optional)), ...dependencies })) found.push({ name: need, range: needed, from: at });
    });
    next = found;
  }
  return placed;
};

export const toLock = (text) => new Map(text.split(',').filter(Boolean).map((one) => { const cut = one.lastIndexOf('@'); return [one.slice(0, cut), one.slice(cut + 1)]; }));
export const fromLock = (lock) => [...lock].map(([place, version]) => `${place}@${version}`).sort().join(',');

/// The files that `code` needs, and the list of versions that gives the same files again. `held` is such a list.
export const packagesFor = async (code, held = '') => {
  const wanted = imported(code), before = toLock(held);
  const lock = !wanted.length ? '' : wanted.every((name) => before.has(name)) ? held : fromLock(await plan(wanted, before));
  const parts = await Promise.all([...toLock(lock)].map(async ([place, version]) => (await contents(`${names(place).at(-1)}@${version}`)).map((f) => ({ path: `${folder(place)}/${f.path}`, text: f.text }))));
  const files = parts.flat();
  if (files.reduce((sum, f) => sum + f.text.length, 0) > MOST_BYTES) throw new Error('These packages are too large for this page.');
  return { files, lock };
};
