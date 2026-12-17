import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { smoke } from './smoke.mjs';

test('smoke checks detect stale releases and broken video seeking', async t => {
  let rangeStatus = 206;
  const server = createServer((request, response) => {
    if (request.url === '/health') return response.end('{"ok":true}');
    if (request.url.startsWith('/assets/deployment.json')) return response.end('{"sha":"new"}');
    if (request.url === '/') return response.end('<video poster="/poster.jpg"><source src="/tour.mp4"></video>');
    if (request.url === '/poster.jpg') return response.end();
    assert.equal(request.headers.range, 'bytes=0-1023');
    response.writeHead(rangeStatus);
    response.end(Buffer.alloc(1024));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  await smoke(origin, 'new');
  await assert.rejects(smoke(origin, 'old'), /Unexpected deployed release/);
  rangeStatus = 200;
  await assert.rejects(smoke(origin, 'new'), /progressive seeking/);
});
