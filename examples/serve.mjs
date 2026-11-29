import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('trail-notes.html', import.meta.url));

export function demoServer(requests = []) {
  return createServer((request, response) => {
    const url = new URL(request.url, 'http://' + request.headers.host);
    requests.push({ method: request.method, path: url.pathname + url.search, headers: request.headers });
    if (request.method === 'GET' && ['/', '/trail'].includes(url.pathname)) {
      return response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Set-Cookie': 'demo_session=synthetic; Path=/; HttpOnly; SameSite=Lax'
      }).end(page);
    }
    if (url.pathname === '/robots.txt') {
      return response.writeHead(200, { 'Content-Type': 'text/plain' })
        .end(`User-agent: *\nDisallow: /private/\nSitemap: ${url.origin}/sitemap.xml\n`);
    }
    if (url.pathname === '/sitemap.xml') {
      return response.writeHead(200, { 'Content-Type': 'application/xml' }).end(
        `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url.origin}/trail</loc></url></urlset>`);
    }
    if (url.pathname === '/redirect') return response.writeHead(302, { Location: 'https://redirect.example.org/' }).end();
    if (['/routes', '/export-demo'].includes(url.pathname)) return response.writeHead(204).end();
    response.writeHead(404).end();
  });
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const server = demoServer();
  server.listen(Number(process.env.PORT || 0), '127.0.0.1', () => {
    console.log(`Demo page: http://127.0.0.1:${server.address().port}/trail`);
  });
}
