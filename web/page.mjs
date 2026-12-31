/// The page: a run as a strip of paper, and the ways to change it. All that a run needs is in the address, after the `#`.
import { EXPRESS_4, EXPRESS_5, PG } from './locks.mjs';
import { imported, packagesFor, toLock } from './packages.mjs';

const $ = (id) => document.getElementById(id);
/// The worlds that a shop can be in. `npm` has the versions of the packages that its handlers were written for, and `calm` says what
/// happens without a fault. If the shop `crashes`, its process can die at any step. A database can always, and its file is its SQL.
const WORLDS = {
  shop: { name: 'A paid order', nodes: ['payments', 'shop', 'warehouse'], files: { payments: 'demo/payments', warehouse: 'demo/warehouse' }, npm: '', env: {}, crashes: true, calm: 'the order goes through once and everybody is happy' },
  stripe: { name: 'One order, one charge', nodes: ['queue', 'shop', 'api.stripe.com'], files: { queue: 'stripe/queue', 'api.stripe.com': 'stripe/stripe-api' }, npm: 'stripe@23.4.0,zod@4.6.7', env: { STRIPE_KEY: 'sk_test_not_a_real_key' }, crashes: true, calm: 'the customer pays once and everybody is happy' },
  signup: { name: 'One customer, one welcome', nodes: ['website', 'shop', 'mail'], files: { website: 'express/website', mail: 'express/mail' }, npm: EXPRESS_4, env: {}, crashes: false, calm: 'the customer gets one email and everybody is happy' },
  payment: { name: 'One payment, one transaction', nodes: ['payments', 'shop', 'db'], files: { payments: 'postgres/payments', db: 'postgres/schema.sql' }, npm: PG, env: {}, crashes: true, calm: 'the payment counts once and everybody is happy' },
};
/// The handlers, each with its world, its file, and its packages if they are not those of the world.
const VERSIONS = {
  shop: ['shop', 'demo/shop'], 'shop-write-first': ['shop', 'demo/shop-write-first'], 'shop-key': ['shop', 'demo/shop-key'],
  stripe: ['stripe', 'stripe/shop'], 'stripe-key': ['stripe', 'stripe/shop-key'],
  'express-4': ['signup', 'express/shop'], 'express-5': ['signup', 'express/shop', EXPRESS_5],
  postgres: ['payment', 'postgres/shop'], 'postgres-lock': ['payment', 'postgres/shop-lock'], 'postgres-serializable': ['payment', 'postgres/shop-serializable'],
};
const MOST_WORLDS = 10_000, BATCH = 250;
/// How long a program may keep the worker busy before the page ends it.
const PATIENCE_MS = 10_000;

/// A program is named without its ending, and the SQL of a database with it.
const isDatabase = (path) => path.endsWith('.sql');
const texts = [...Object.values(VERSIONS).map(([, path]) => path), ...Object.values(WORLDS).flatMap((w) => Object.values(w.files))];
const code = Object.fromEntries(await Promise.all(texts.map(async (path) => [path, await (await fetch(isDatabase(path) ? path : `${path}.js`)).text()])));

// What the address says.
let version = 'shop', mine = '', faults = [], place = 'shop';
/// The packages of the visitor's own handler, with their exact versions.
let npm = '';
let run, at = 0, file = 'shop';
/// The next seed to look at, and the fault lists that were already shown for this handler.
let seed = 1, shown = new Set();

const pack = async (text) => {
  const packed = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  return btoa(String.fromCharCode(...packed)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};
const unpack = async (packed) => {
  const raw = Uint8Array.from(atob(packed.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
};
const toText = (list) => list.map((f) => `${f.site}.${f.nth}=${f.value}`).join(',');
const fromText = (text) => [...text.matchAll(/([a-z]+:[^,=]+)\.(\d+)=(\d+)/g)].map(([, site, nth, value]) => ({ site, nth: +nth, value: +value }));

const readAddress = async () => {
  const given = new URLSearchParams(location.hash.slice(1));
  // An address that says nothing opens the run that this page is about.
  if (![...given].length) { version = place = 'shop'; faults = fromText('crash:shop.3=1'); return; }
  version = Object.hasOwn(VERSIONS, given.get('v')) ? given.get('v') : 'shop';
  place = VERSIONS[version][0];
  faults = fromText(given.get('faults') ?? '');
  if (given.has('code')) { try { mine = await unpack(given.get('code')); npm = given.get('npm') ?? ''; version = 'mine'; } catch { version = place = 'shop'; } }
};
const address = async () => {
  const out = version === 'mine' ? `v=${place}&code=${await pack(mine)}${npm && `&npm=${npm}`}` : `v=${version}`;
  return `#${out}&faults=${toText(faults)}`;
};

// The worker answers one question after another. If one takes too long, a new worker takes its place.
let worker, last = 0, pending = new Map();
const startWorker = () => {
  worker = new Worker(new URL('worker.mjs', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { const p = pending.get(data.id); pending.delete(data.id); if (!p) return; clearTimeout(p.timer); data.error ? p.reject(new Error(data.error)) : p.resolve(data.ok); };
  worker.onerror = () => endWorker('The simulator does not start in this browser.');
};
const endWorker = (why) => { worker.terminate(); const all = [...pending.values()]; pending = new Map(); startWorker(); for (const p of all) { clearTimeout(p.timer); p.reject(new Error(why)); } };
startWorker();
const ask = async (question) => {
  const given = scenario(), text = source();
  const isMine = version === 'mine', programs = nodes().filter((name) => name !== base()).map(textOf).join('\n');
  $('packages').textContent = 'Getting packages from npm…';
  const { files, lock } = await packagesFor(programs, isMine ? npm : lockOf(version)).catch((e) => { $('packages').textContent = ''; throw e; });
  if (isMine && version === 'mine' && text === mine && npm !== lock) { npm = lock; history.replaceState(null, '', await address()); }
  // Those that it names itself, and how many these need.
  const all = toLock(lock), own = imported(text).filter((name) => all.has(name)).map((name) => `${name} ${all.get(name)}`), others = all.size - own.length;
  $('packages').textContent = lock && `With ${own.join(', ')}${others ? ` and ${others} package${others > 1 ? 's' : ''} that ${own.length > 1 ? 'they need' : 'it needs'}` : ''} from npm.`;
  return tell({ scenario: { ...given, files }, key: JSON.stringify([given, lock]), ...question });
};
const tell = (question) => new Promise((resolve, reject) => {
  const id = ++last;
  pending.set(id, { resolve, reject, timer: setTimeout(() => endWorker('The program does not stop.'), PATIENCE_MS + (last === 1 ? 30_000 : 0)) });
  worker.postMessage({ id, ...question });
});
const source = () => version === 'mine' ? mine : code[VERSIONS[version][1]];
const lockOf = (version) => VERSIONS[version][2] ?? WORLDS[VERSIONS[version][0]].npm;
const nodes = () => WORLDS[place].nodes;
/// The database of this world, if it has one.
const base = () => nodes().find((name) => isDatabase(WORLDS[place].files[name] ?? ''));
const textOf = (name) => name === 'shop' ? source() : code[WORLDS[place].files[name]];
const scenario = () => ({ name: WORLDS[place].name, faults: 3, until_ms: 600_000, nodes: nodes().map((name) => ({ name, code: textOf(name), crashes: name === base() || (name === 'shop' && WORLDS[place].crashes), env: name === 'shop' ? WORLDS[place].env : {}, postgres: name === base() })) });
/// `stripe` for `api.stripe.com`.
const short = (name) => name.split('.').at(-2) ?? name;

const element = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const drawn = (tag, props) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); return e; };

const seconds = (us) => (us / 1e6).toFixed(3);
const span = (us) => us >= 60e6 ? `${Math.round(us / 60e6)} min` : us >= 1e6 ? `${+(us / 1e6).toFixed(1)} s` : `${Math.round(us / 1000)} ms`;
/// Whether a process ended by an error, and not because it wanted to.
const hasFailed = (s) => s.kind === 'exit' && s.text.startsWith('nobody');
const sentence = (s) => ({
  send: `asks ${short(s.peer)}: ${s.text}`, receive: `gets ${s.text}`, answer: `answers ${s.text}`, got: `hears ${s.text} from ${short(s.peer)}`,
  leave: `stops waiting for ${short(s.peer)}`, wait: 'has to wait for a lock', failed: `has no answer from ${short(s.peer)}: ${s.text}`,
  crash: s.text.includes('power') ? 'loses power' : 'dies', lost: `sends ${s.text.replace(' gets lost', ', which gets lost')}`,
  read: s.text.replace(/^(read|list)/, '$1s'), write: s.text.replace(/^(\w+)/, '$1s'), log: `logs ${s.text}`, exit: `${hasFailed(s) ? 'dies' : 'ends'}: ${s.text}`, broken: `sees: ${s.text}`,
})[s.kind] ?? s.text;
const isFault = (s) => ['crash', 'lost', 'broken'].includes(s.kind) || hasFailed(s) || s.chances.some((c) => c.value > 0);

/// What a fault would do, in words, for each value it can have.
const choices = (c) => {
  const [kind, where] = c.site.split(':');
  if (kind === 'crash' && where === base()) return [[1, 'Kill the database']];
  if (kind === 'lose' && where.split('>').includes(base())) return [[1, 'Break this connection']];
  if (kind === 'crash') return [[1, `Kill the ${where} process`], [Math.max(2, c.value), `Cut the power of the ${where}`]];
  if (kind === 'lose') return [[1, 'Lose this message']];
  return [[1, 'Delay it 0.2 s'], [2, 'Delay it 2 s'], [3, 'Delay it 6 s']];
};

const describe = (list) => {
  if (!list.length && run.broken) return 'No fault was needed for that.';
  if (!list.length) return `Without a fault, ${WORLDS[place].calm}. Pick a step with a red ring and break something, or let the machine look.`;
  const words = list.map((f) => {
    const [kind, where] = f.site.split(':'), [from, to] = where.split('>').map(short);
    if (kind === 'crash' && where === base()) return 'the database died';
    if (kind === 'lose' && where.split('>').includes(base())) return `a connection between ${from} and ${to} broke`;
    if (kind === 'crash') return f.value === 1 ? `the ${where} process died` : `the ${where} lost power`;
    return kind === 'lose' ? `a message from ${from} to ${to} got lost` : `a message from ${from} to ${to} was late`;
  });
  const text = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
  return `${text[0].toUpperCase()}${text.slice(1)}. ${run.broken ? 'That is all it takes.' : 'The handler survived that.'}`;
};

const draw = () => {
  document.body.classList.toggle('is-broken', run.broken !== null);
  const [, name, why] = run.broken?.match(/^(\S+) does not start: ([^]*)/) ?? [];
  $('verdict').textContent = name ? `The ${name} does not start` : run.broken ? run.broken[0].toUpperCase() + run.broken.slice(1) : 'Nothing broke';
  $('story').textContent = why ?? describe(run.faults);
  $('story').classList.toggle('is-code', why !== undefined);
  $('calm').disabled = !run.faults.length;

  const css = getComputedStyle(document.documentElement);
  const row = parseInt(css.getPropertyValue('--row')), lane = parseInt(css.getPropertyValue('--lane'));
  const x = (name) => (nodes().indexOf(name) + .5) * lane;
  const rows = [], y = [];
  let height = 0, before = 0;
  const hasLines = run.steps.some((s) => s.line > 1);
  run.steps.forEach((s, i) => {
    if (s.at_us - before > 400_000) { rows.push(element('li', { className: 'gap', textContent: `${span(s.at_us - before)} later` })); height += row; }
    before = s.at_us;
    y.push(height + row / 2);
    height += row;
    const button = element('button', { onclick: () => select(i), className: `${isFault(s) ? 'is-fault' : ''} ${s.chances.length ? 'can-fail' : ''}` }, element('time', { textContent: seconds(s.at_us) }), element('span', {}, element('b', { textContent: short(s.node) }), ...(hasLines && s.line ? [' ', element('i', { textContent: s.line, title: `Connection ${s.line}` })] : []), ` ${sentence(s)}`));
    rows.push(element('li', {}, button));
  });
  $('steps').replaceChildren(...rows);
  $('lanes').replaceChildren(...nodes().map((name) => element('span', { textContent: short(name) })));

  const lines = [];
  for (const name of nodes()) {
    // The life of a process, with a gap where it was dead.
    let from = 0, isDead = false;
    run.steps.forEach((s, i) => {
      if (s.node !== name) return;
      if (s.kind === 'crash' || s.kind === 'exit') { isDead = true; lines.push(drawn('line', { class: 'life', x1: x(name), x2: x(name), y1: from, y2: y[i] })); from = y[i]; }
      if (s.kind === 'boot') { isDead = false; lines.push(drawn('line', { class: 'dead', x1: x(name), x2: x(name), y1: from, y2: y[i] })); from = y[i]; }
    });
    if (!isDead) lines.push(drawn('line', { class: 'life', x1: x(name), x2: x(name), y1: from, y2: height }));
  }
  const cross = (cx, cy, r = 6) => drawn('path', { class: 'mark', d: `M${cx - r} ${cy - r}l${2 * r} ${2 * r}m0 ${-2 * r}l${-2 * r} ${2 * r}` });
  run.steps.forEach((s, i) => {
    const goes = ['send', 'answer', 'lost'].includes(s.kind) && s.peer !== '' && nodes().includes(s.peer);
    if (goes) {
      const ends = s.kind === 'send' ? ['receive'] : ['got'];
      const to = s.kind === 'lost' ? -1 : run.steps.findIndex((o, j) => j > i && o.message === s.message && ends.includes(o.kind));
      const late = s.chances.some((c) => c.value > 0);
      const x1 = x(s.node), x2 = x(s.peer), side = Math.sign(x2 - x1);
      if (to < 0) {
        const cx = x1 + (x2 - x1) * .55, cy = y[i] + row * .3;
        lines.push(drawn('line', { class: s.kind === 'lost' ? 'fault' : '', x1, y1: y[i], x2: cx, y2: cy }));
        if (s.kind === 'lost') lines.push(cross(cx, cy, 5));
      } else {
        lines.push(drawn('path', { class: late ? 'fault' : '', d: `M${x1} ${y[i]}L${x2 - side * 3} ${y[to]}` }));
        const angle = Math.atan2(y[to] - y[i], x2 - x1), tip = [x2 - side * 3, y[to]];
        lines.push(drawn('path', { class: late ? 'fault' : '', d: [-.45, .45].map((a) => `M${tip}L${tip[0] - 8 * Math.cos(angle + a)} ${tip[1] - 8 * Math.sin(angle + a)}`).join('') }));
      }
    }
    if (s.kind === 'crash' || s.kind === 'broken' || hasFailed(s)) lines.push(cross(x(s.node), y[i])); else lines.push(drawn('circle', { cx: x(s.node), cy: y[i], r: 3 }));
  });
  $('lines').setAttribute('width', lane * nodes().length);
  $('lines').setAttribute('height', height);
  $('lines').replaceChildren(...lines);
  // Infinity asks for the last fault, or else for the first place that can have one.
  if (at === Infinity) { at = run.steps.findLastIndex((s) => s.chances.some((c) => c.value > 0)); if (at < 0) at = run.steps.findIndex((s) => s.chances.length); }
  select(at, false);
};

/// Rows as lines, with ` | ` between the values and the names of the columns first.
const table = (text) => {
  const [head, ...rows] = text.split('\n').map((line) => line.split(' | '));
  const row = (tag, cells) => element('tr', {}, ...cells.map((c) => element(tag, { textContent: c })));
  return element('table', {}, row('th', head), ...(rows.length ? rows.map((r) => row('td', r)) : [element('tr', {}, element('td', { colSpan: head.length, textContent: 'no rows' }))]));
};

const select = (i, focus = true) => {
  at = Math.max(0, Math.min(i, run.steps.length - 1));
  const buttons = $('steps').querySelectorAll('button');
  buttons.forEach((b, j) => { if (j === at) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.tabIndex = j === at ? 0 : -1; });
  if (focus) buttons[at]?.focus();
  const s = run.steps[at];
  if (!s) return;
  $('moment').textContent = `At ${seconds(s.at_us)} s, ${short(s.node)} ${sentence(s)}`;
  const options = s.chances.flatMap((c) => choices(c).map(([value, text]) => {
    const isOn = c.value === value;
    return element('button', { textContent: text, ariaPressed: String(isOn), onclick: () => change(at, c, isOn ? 0 : value) });
  }));
  $('chances').replaceChildren(...(options.length ? options : [element('p', { textContent: 'No fault is possible at this step. Pick one with a red ring.' })]));
  const disk = run.disks.filter((d) => d.node === (base() ?? 'shop') && d.step <= at).at(-1);
  $('kept').textContent = base() ? 'Tables, with all that is committed' : 'Files on the disk of the shop';
  $('disk').replaceChildren(...(disk?.files.length ? disk.files.flatMap((f) => [element('dt', { textContent: f.name }), element('dd', {}, base() ? table(f.text) : f.text || '(empty)')]) : [element('p', { textContent: 'None.' })]));
};

/// Another past gives another future: faults before this step stay, and those after it go away with the time they were in.
const change = (step, chance, value) => {
  faults = run.steps.slice(0, step + 1).flatMap((s) => s.chances).filter((c) => c.value > 0 && !(c.site === chance.site && c.nth === chance.nth));
  if (value) faults.push({ ...chance, value });
  void go();
};

const fail = (e) => { $('story').classList.remove('is-code'); $('verdict').textContent = 'The world stopped'; $('story').textContent = e.message; };
let replays = 0;
const replay = async () => {
  // A download can take longer than the next change.
  const mark = ++replays;
  try { const next = await ask({ faults: toText(faults) }); if (mark === replays) { run = next; draw(); } } catch (e) { if (mark === replays) fail(e); }
};
/// Runs the world again and writes the address, so that the Back button is a way back in time.
const go = async () => {
  const next = await address();
  if (next !== location.hash) history.pushState(null, '', next);
  await replay();
};

const show = () => {
  if (!nodes().includes(file)) file = 'shop';
  // The shop comes first: it is the one that can change.
  $('files').replaceChildren(...['shop', ...nodes().filter((n) => n !== 'shop')].map((name) => element('button', { textContent: name === base() ? 'schema.sql' : `${short(name)}.js`, ariaPressed: String(name === file), onclick: () => { file = name; show(); } })));
  $('packages').hidden = file !== 'shop';
  $('versions').hidden = $('note').hidden = file !== 'shop';
  $('versions').style.display = file === 'shop' ? '' : 'none';
  $('source').readOnly = file !== 'shop';
  $('version').querySelector('[value=mine]').hidden = mine === '';
  $('version').value = version;
  $('source').value = textOf(file);
};
const forget = () => { seed = 1; shown = new Set(); $('find').textContent = 'Look for a bug'; };

$('find').onclick = async () => {
  $('find').disabled = true;
  try {
    for (let tried = 0; tried < MOST_WORLDS;) {
      $('verdict').textContent = `${tried.toLocaleString('en')} worlds…`;
      $('story').textContent = 'Each one gets up to three faults, by chance.';
      const found = await ask({ seed, count: BATCH });
      seed += found.tried;
      tried += found.tried;
      if (found.broken === null || shown.has(toText(found.fewest))) continue;
      shown.add(toText(found.fewest));
      faults = found.fewest;
      at = Infinity;
      await go();
      $('story').textContent += ` World ${(seed - 1).toLocaleString('en')} of the search met it.`;
      $('find').textContent = 'Look for another one';
      return;
    }
    const n = MOST_WORLDS.toLocaleString('en');
    const isFirst = shown.size === 0;
    if (isFirst) faults = [];
    await go();
    $('verdict').textContent = isFirst ? `${n} worlds, and nothing broke` : `No other way in ${n} worlds`;
    if (isFirst) $('story').textContent = 'That is not a proof. It is ten thousand lives of this handler, each with up to three faults.';
    if (isFirst) document.body.classList.remove('is-broken');
  } catch (e) { fail(e); } finally { $('find').disabled = false; }
};
$('calm').onclick = () => { faults = []; at = Infinity; void go(); };
$('share').onclick = async () => {
  history.replaceState(null, '', await address());
  try { await navigator.clipboard.writeText(location.href); $('share').textContent = 'Copied'; } catch { $('share').textContent = 'Copy the address of this page'; }
  setTimeout(() => { $('share').textContent = 'Copy link to this run'; }, 2000);
};
$('version').onchange = () => { version = $('version').value; place = VERSIONS[version]?.[0] ?? place; forget(); show(); faults = []; at = Infinity; void go(); };
let typing;
$('source').oninput = () => {
  // A handler that somebody changes keeps the packages that it had.
  if (version !== 'mine') npm = lockOf(version);
  mine = $('source').value;
  version = 'mine';
  $('version').querySelector('[value=mine]').hidden = false;
  $('version').value = 'mine';
  forget();
  clearTimeout(typing);
  typing = setTimeout(go, 500);
};
$('steps').onkeydown = (e) => {
  const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: Infinity }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  select(to);
};
matchMedia('(max-width: 560px)').onchange = () => { if (run) draw(); };
const open = async () => { await readAddress(); at = Infinity; forget(); show(); await replay(); };
onpopstate = open;
await open();
