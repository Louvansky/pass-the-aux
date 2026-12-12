'use strict';

const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const page = readFileSync(join(__dirname, 'music-import.html'));
const userAgent = 'PassTheAuxImport/0.1 ( https://github.com/Louvansky/pass-the-aux )';
const profile = /^\/stats\/user\/([^/]{1,400})\/(artists|recordings|releases)$/;
const playlist = /^\/playlist\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const periods = new Set(['all_time', 'year', 'month', 'week']);

async function serve(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') return response.writeHead(405).end();
  if (request.url === '/' || request.url === '/music-import.html') {
    return response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page);
  }

  try {
    const incoming = new URL(request.url, 'http://localhost');
    if (!incoming.pathname.startsWith('/lookup/')) return response.writeHead(404).end();
    const path = incoming.pathname.slice('/lookup'.length);
    const range = incoming.searchParams.get('range');
    const match = profile.exec(path);
    const upstream = new URL('https://api.listenbrainz.org/1/');
    if (match) {
      const [, encodedUser, type] = match;
      const username = decodeURIComponent(encodedUser);
      if (!username || username.length > 100 || /[\x00-\x1f\x7f/?#\\]/.test(username) ||
          username === '.' || username === '..' || !periods.has(range)) {
        return response.writeHead(400).end();
      }
      upstream.pathname += `stats/user/${encodeURIComponent(username)}/${type}`;
      upstream.search = new URLSearchParams({ range, count: '25' });
    } else if (playlist.test(path)) {
      upstream.pathname += path.slice(1);
    } else return response.writeHead(400).end();

    const result = await fetch(upstream, {
      headers: { 'User-Agent': userAgent, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(6500),
    });
    if (!result.ok || result.status === 204) {
      await result.body?.cancel();
      const reset = result.headers.get('X-RateLimit-Reset-In');
      if (reset && /^\d+$/.test(reset)) response.setHeader('X-RateLimit-Reset-In', reset);
      return response.writeHead(result.status).end();
    }
    if (!result.headers.get('Content-Type')?.includes('application/json')) {
      await result.body?.cancel();
      return response.writeHead(503).end();
    }
    const chunks = [];
    let bytes = 0;
    for await (const chunk of result.body) {
      bytes += chunk.length;
      if (bytes > 4 * 1024 * 1024) return response.writeHead(413).end();
      chunks.push(chunk);
    }
    response.writeHead(200, { 'Content-Type': 'application/json' }).end(Buffer.concat(chunks));
  } catch (error) {
    response.writeHead(error instanceof URIError ? 400 : 503).end();
  }
}

if (require.main === module) {
  createServer(serve).listen(8123, '127.0.0.1', () => {
    console.log('Open http://127.0.0.1:8123/');
  });
}

module.exports = serve;
