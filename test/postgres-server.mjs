// Puts the simulated PostgreSQL behind a real port, so that real clients can talk to it.
import net from 'node:net';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export async function serve(port = 0) {
  const child = spawn(fileURLToPath(new URL('../build/postgres-driver', import.meta.url)), { stdio: ['pipe', 'pipe', 'inherit'] });
  const sockets = new Map();
  let count = 0, timer;
  const tell = line => { if (child.exitCode === null) child.stdin.write(`${line} ${Date.now() * 1000}\n`); };
  createInterface({ input: child.stdout }).on('line', line => {
    const [kind, a, b] = line.split(' ');
    if (kind === 'data') sockets.get(+a)?.write(Buffer.from(b ?? '', 'base64'));
    if (kind === 'end') { sockets.get(+a)?.end(); sockets.delete(+a); }
    if (kind === 'due') { clearTimeout(timer); if (a !== '-') timer = setTimeout(() => tell('wake'), Math.max(0, a / 1000 - Date.now()) + 1); }
  });
  child.on('exit', code => { if (code) console.error(`the database ended with ${code}`); for (const s of sockets.values()) s.destroy(); });
  const server = net.createServer(socket => {
    const id = count++;
    sockets.set(id, socket);
    tell('open');
    socket.on('data', d => tell(`data ${id} ${d.toString('base64')}`));
    socket.on('close', () => { if (sockets.delete(id)) tell(`close ${id}`); });
    socket.on('error', () => {});
  });
  await new Promise(done => server.listen(port, '127.0.0.1', done));
  return { port: server.address().port, crash: () => { tell('crash'); for (const s of sockets.values()) s.destroy(); sockets.clear(); }, stop() { clearTimeout(timer); server.close(); for (const s of sockets.values()) s.destroy(); child.kill(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await serve(+(process.argv[2] ?? 5500))).port);
