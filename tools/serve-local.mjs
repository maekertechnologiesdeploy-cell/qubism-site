// A local stand-in for Vercel, for checking the site before it is pushed.
//
// It serves the repository root the way vercel.json asks Vercel to:
//   - cleanUrls: /technology serves technology.html, and /technology.html
//     redirects (308) to /technology;
//   - the response headers listed in vercel.json, including the
//     Content-Security-Policy, so a CSP mistake shows up here first;
//   - 404.html, with status 404, for anything that does not exist.
// Only the source patterns this repository uses are understood: exact paths
// and a trailing "(.*)".
//
// Usage: node tools/serve-local.mjs [port]     (default port 4173)

import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const VERCEL_CONFIG = JSON.parse(readFileSync(join(SITE_ROOT, 'vercel.json'), 'utf8'));
const PORT = Number(process.argv[2] ?? 4173);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function sourceMatches(source, requestPath) {
  if (source.endsWith('(.*)')) {
    return requestPath.startsWith(source.slice(0, -'(.*)'.length));
  }
  return source === requestPath;
}

function headersFor(requestPath) {
  const headers = {};
  for (const rule of VERCEL_CONFIG.headers ?? []) {
    if (sourceMatches(rule.source, requestPath)) {
      for (const { key, value } of rule.headers) {
        headers[key] = value;
      }
    }
  }
  return headers;
}

/** The file on disk for a request path, or null. Never escapes the site root. */
function resolveFile(requestPath) {
  const candidates = requestPath.endsWith('/')
    ? [join(requestPath, 'index.html')]
    : [requestPath, `${requestPath}.html`];

  for (const candidate of candidates) {
    const filePath = normalize(join(SITE_ROOT, candidate));
    if (!filePath.startsWith(SITE_ROOT + sep) && filePath !== SITE_ROOT) {
      return null;
    }
    try {
      if (statSync(filePath).isFile()) {
        return filePath;
      }
    } catch {
      // Not this candidate; try the next.
    }
  }
  return null;
}

function send(response, { status, filePath, requestPath }) {
  const body = readFileSync(filePath);
  const contentType = CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream';
  response.writeHead(status, { 'Content-Type': contentType, ...headersFor(requestPath) });
  response.end(body);
}

const server = createServer((request, response) => {
  const requestPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);

  if (requestPath.endsWith('.html')) {
    const cleanPath = requestPath === '/index.html' ? '/' : requestPath.slice(0, -'.html'.length);
    response.writeHead(308, { Location: cleanPath });
    response.end();
    return;
  }

  const filePath = resolveFile(requestPath);
  if (filePath) {
    send(response, { status: 200, filePath, requestPath });
  } else {
    send(response, { status: 404, filePath: join(SITE_ROOT, '404.html'), requestPath });
  }
  console.log(`${request.method} ${requestPath} -> ${filePath ? 200 : 404}`);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Serving ${SITE_ROOT} at http://127.0.0.1:${PORT}`);
});
