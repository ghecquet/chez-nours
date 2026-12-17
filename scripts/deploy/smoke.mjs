import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

export async function smoke(origin, sha) {
  const get = async (path, options = {}) => {
    const response = await fetch(new URL(path, origin), {
      ...options, signal: AbortSignal.timeout(15_000), cache: 'no-store',
    });
    assert.ok(response.ok, `${path}: HTTP ${response.status}`);
    return response;
  };
  const health = await (await get('/health')).json();
  assert.equal(health.ok, true);
  if (sha) {
    const version = await (await get(`/assets/deployment.json?release=${sha}`)).json();
    assert.equal(version.sha, sha, 'Unexpected deployed release');
  }
  const html = await (await get('/')).text();
  const video = /<source\s+src="([^"]+\.mp4)"/.exec(html)?.[1];
  assert.ok(video, 'Property tour is missing');
  const response = await get(video, { headers: { Range: 'bytes=0-1023' } });
  assert.equal(response.status, 206, 'Video must support progressive seeking');
  assert.equal((await response.arrayBuffer()).byteLength, 1024);
  const poster = /<video[^>]*poster="([^"]+)"/s.exec(html)?.[1];
  assert.ok(poster, 'Video poster is missing');
  await get(poster, { method: 'HEAD' });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let failure;
  for (let attempt = 0; attempt < 12; attempt++) {
    try { await smoke(process.argv[2], process.argv[3]); failure = null; break; }
    catch (error) { failure = error; await new Promise(resolve => setTimeout(resolve, 1000)); }
  }
  if (failure) throw failure;
  console.log('Release health, media and progressive playback verified.');
}
