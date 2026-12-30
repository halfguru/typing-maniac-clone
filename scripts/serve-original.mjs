#!/usr/bin/env node
/**
 * Dev-only comparison server: runs the original SWF in Ruffle next to the
 * modern build so visuals can be compared side by side.
 *
 * Usage:
 *   npm run compare   # builds dist/ and starts the server
 *   npm run original  # starts the server using the existing dist/
 */

import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SWF_PATH = join(ROOT, 'reference', 'typing-maniac.swf');
const DIST_DIR = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 8090;
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

function originalPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Original Typing Maniac (Ruffle)</title>
  <style>
    html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: #000; }
    body { display: flex; align-items: center; justify-content: center; }
    ruffle-player { width: 625px; height: 510px; display: block; }
  </style>
</head>
<body>
  <div id="ruffle"></div>
  <script src="https://unpkg.com/@ruffle-rs/ruffle"></script>
  <script>
    window.RufflePlayer = window.RufflePlayer || {};
    window.RufflePlayer.config = {
      autoplay: 'on',
      unmuteOnClick: true,
      splashScreen: false,
      backgroundColor: '#000000',
    };
    window.addEventListener('load', () => {
      const player = window.RufflePlayer.newest().createPlayer();
      document.getElementById('ruffle').appendChild(player);
      player.load({ url: '/game.swf', allowScriptAccess: true, autoplay: 'on' });
    });
  </script>
</body>
</html>`;
}

function missingDistPage() {
  return `<!doctype html>
<html lang="en">
<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#071014;color:#fff2d4;font-family:system-ui,sans-serif;text-align:center">
  <div>
    <p style="font-size:18px;font-weight:700">Modern build not found</p>
    <p style="color:#9d8b70">Run <code>npm run build</code> or <code>npm run compare</code>.</p>
  </div>
</body>
</html>`;
}

function comparePage() {
  const hasBuild = existsSync(join(DIST_DIR, 'index.html'));
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Typing Maniac — Original vs Modern HD</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; min-height: 100%; background: #040a0d; color: #fff2d4; font-family: system-ui, sans-serif; }
    body { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 8px; }
    header { display: flex; align-items: center; gap: 14px; font-size: 12px; letter-spacing: 1.4px; text-transform: uppercase; color: #d7a45a; }
    header strong { color: #ffe2a6; font-size: 13px; }
    .panes { display: flex; gap: 8px; align-items: flex-start; justify-content: center; flex-wrap: wrap; }
    .pane { display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .pane span { font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; color: #d8c29a; }
    iframe { width: 625px; height: 510px; border: 1px solid #d7a45a; background: #000; box-shadow: 0 8px 28px rgba(0,0,0,.55); }
    .note { font-size: 11px; color: #9d8b70; text-align: center; }
  </style>
</head>
<body>
  <header><strong>Typing Maniac</strong><span>Original SWF (Ruffle) vs Modern HD build</span></header>
  <div class="panes">
    <div class="pane">
      <span>Original (Ruffle)</span>
      <iframe src="/original" title="Original Typing Maniac in Ruffle"></iframe>
    </div>
    <div class="pane">
      <span>Modern HD recreation</span>
      <iframe src="/game/" title="Modern Typing Maniac"></iframe>
    </div>
  </div>
  <p class="note">${
    hasBuild
      ? 'Click the original player once to enable audio, then click PLAY. Ruffle loads from unpkg.com.'
      : 'Modern dist/ not found — run <code>npm run build</code> or <code>npm run compare</code>.'
  }</p>
</body>
</html>`;
}

function safeDistPath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const relativePath = normalize(decoded).replace(/^([/\\])+/, '');
  const fullPath = resolve(DIST_DIR, relativePath);
  const distRoot = resolve(DIST_DIR) + sep;
  if (fullPath !== resolve(DIST_DIR) && !fullPath.startsWith(distRoot)) {
    return null;
  }
  return fullPath;
}

function serveFile(res, filePath) {
  const ext = extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  createReadStream(filePath).pipe(res);
}

function maybeOpenBrowser(url) {
  if (!process.argv.includes('--open')) {
    return;
  }
  try {
    const command =
      process.platform === 'win32'
        ? spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true })
        : spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], {
            stdio: 'ignore',
            detached: true,
          });
    command.unref();
  } catch {
    // Opening the browser is best-effort; the URL is printed below.
  }
}

if (!existsSync(SWF_PATH)) {
  console.error(`Original SWF not found at ${SWF_PATH}. Place it under reference/ first.`);
  process.exit(1);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  const pathname = url.pathname;

  if (pathname === '/game.swf') {
    res.writeHead(200, {
      'Content-Type': 'application/x-shockwave-flash',
      'Content-Length': statSync(SWF_PATH).size,
      'Cache-Control': 'no-store',
    });
    createReadStream(SWF_PATH).pipe(res);
    return;
  }

  if (pathname === '/original') {
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
    res.end(originalPage());
    return;
  }

  if (pathname === '/') {
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
    res.end(comparePage());
    return;
  }

  if (pathname === '/game') {
    res.writeHead(302, { Location: '/game/' });
    res.end();
    return;
  }

  if (pathname.startsWith('/game/')) {
    const relativePath = pathname.slice('/game/'.length);
    let filePath = safeDistPath(`/${relativePath}`);
    if (!filePath) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (existsSync(filePath) && statSync(filePath).isDirectory()) {
      filePath = join(filePath, 'index.html');
    }
    if (
      !existsSync(join(DIST_DIR, 'index.html')) &&
      (relativePath === '' || relativePath === 'index.html')
    ) {
      res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
      res.end(missingDistPage());
      return;
    }
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    serveFile(res, filePath);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  const baseUrl = `http://${HOST}:${PORT}`;
  console.log('\nTyping Maniac comparison server');
  console.log(`  Side-by-side: ${baseUrl}/`);
  console.log(`  Original only: ${baseUrl}/original`);
  console.log(`  Modern build: ${baseUrl}/game/`);
  if (!existsSync(join(DIST_DIR, 'index.html'))) {
    console.log('  Modern dist/ not found — run "npm run build" or use "npm run compare".');
  }
  console.log(
    '  Ruffle loads from unpkg.com (internet required). Click the original player once to enable audio.\n',
  );
  maybeOpenBrowser(`${baseUrl}/`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
