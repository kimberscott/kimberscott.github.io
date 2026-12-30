// Local server for the recording page. It listens only on this computer, and
// recordings are saved in recordings/, which git ignores.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MAX_TAKES, PROMPTS, TAKES } from './prompts.js';
import { chooseBest, listRecordings, readTake, saveTake } from './recordings.mjs';

const ROOT = join(import.meta.dirname, '../..');
const PORT = Number(process.env.PORT) || 8173;
const MAX_BYTES = 5_000_000;

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css' };
// Addresses match the repository's folders, so imports work here and in Node.
const PAGE = '/tools/sound-out/record.html';
// The page's own files, and the site's modules it shares.
const FILES = /^\/(tools|public\/files)\/sound-out\/[\w-]+\.(html|js|css)$/;

const promptIds = new Set(PROMPTS.map((p) => p.id));

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('Recording too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function handle(req, res) {
  const send = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(body);
  };
  const { pathname } = new URL(req.url, 'http://localhost');

  if (req.method === 'GET') {
    if (pathname === '/favicon.ico') return send(204, 'image/x-icon');
    if (pathname === '/api/recordings') {
      return send(200, 'application/json', JSON.stringify(await listRecordings()));
    }
    const wav = pathname.match(/^\/recordings\/([a-z-]+)-(\d)\.wav$/);
    if (wav && promptIds.has(wav[1])) {
      const data = await readTake(`${wav[1]}-${wav[2]}`).catch(() => null);
      return data ? send(200, 'audio/wav', data) : send(404, 'text/plain', 'Not recorded');
    }
    if (pathname === '/') return res.writeHead(302, { Location: PAGE }).end();
    const file = FILES.test(pathname) && (await readFile(join(ROOT, pathname)).catch(() => null));
    if (file) return send(200, TYPES[pathname.split('.').pop()], file);
    return send(404, 'text/plain', 'Not found');
  }

  if (req.method === 'PUT') {
    const match = pathname.match(/^\/api\/(recordings|best)\/([a-z-]+)\/(\d)$/);
    const take = Number(match?.[3]);
    const highest = match?.[1] === 'best' ? MAX_TAKES : TAKES;
    if (match && promptIds.has(match[2]) && take >= 1 && take <= highest) {
      if (match[1] === 'best') await chooseBest(match[2], take);
      else await saveTake(match[2], take, await readBody(req));
      return send(200, 'application/json', JSON.stringify(await listRecordings()));
    }
  }
  return send(405, 'text/plain', 'Not allowed');
}

// Checking the Host header stops another website from reaching this server
// through a domain name that points at this computer.
const hosts = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const server = createServer((req, res) => {
  if (!hosts.has(req.headers.host)) {
    res.writeHead(403).end();
    return;
  }
  handle(req, res).catch((error) => {
    console.error(error);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});
server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Port ${PORT} is in use. Try: PORT=${PORT + 1} tools/sound-out/start.sh`
      : error.message,
  );
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Record sounds here: http://localhost:${PORT}/`);
  console.log('Press Control+C to stop.');
});
