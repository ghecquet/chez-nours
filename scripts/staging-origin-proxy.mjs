import http, { createServer } from 'node:http';

const target = { hostname: '127.0.0.1', port: 4396 };
const ownerPublicHost = process.env.OWNER_PUBLIC_HOST ?? 'owner-staging.chez-nours.com';
createServer((request, response) => {
  const requestHost = String(request.headers.host ?? '').split(':')[0].toLowerCase();
  const ownerRequest = requestHost === ownerPublicHost.toLowerCase();
  const upstreamHost = ownerRequest ? 'owner.chez-nours.localhost:4396' : '127.0.0.1:4396';
  const upstreamOrigin = ownerRequest ? 'http://owner.chez-nours.localhost:4396' : 'http://127.0.0.1:4396';
  const proxy = http.request({
    ...target,
    method: request.method,
    path: request.url,
    headers: { ...request.headers, host: upstreamHost, origin: upstreamOrigin },
  }, (upstream) => {
    response.writeHead(upstream.statusCode ?? 502, upstream.headers);
    upstream.pipe(response);
  });
  proxy.on('error', () => { if (!response.headersSent) response.writeHead(502); response.end(); });
  request.pipe(proxy);
}).listen(80, '0.0.0.0', () => console.log('staging origin proxy listening on :80 -> 127.0.0.1:4396'));
