import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { get } from 'node:http';
import { createGameHost } from '../server.mjs';

async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'gh-'));
  await mkdir(join(root, 'demo/1.0.0'), { recursive: true });
  await writeFile(join(root, 'demo/1.0.0/index.html'), '<html></html>');
  await writeFile(join(root, 'demo/1.0.0/game.js'), 'console.log(1)');
  const outside = await mkdtemp(join(tmpdir(), 'gh-outside-'));
  await writeFile(join(outside, 'secret.txt'), 'nope');
  await writeFile(join(root, 'secret.txt'), 'nope');
  await symlink(join(outside, 'secret.txt'), join(root, 'demo/1.0.0/link.txt'));
  const server = createGameHost(root);
  await new Promise((r) => server.listen(0, r));
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}

test('serves game files with isolation headers', async () => {
  const { server, base } = await setup();
  try {
    const r = await fetch(`${base}/g/demo/1.0.0/index.html`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-security-policy'), /frame-ancestors http:\/\/localhost:3000/);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('set-cookie'), null);
    const js = await fetch(`${base}/g/demo/1.0.0/game.js`);
    assert.match(js.headers.get('cache-control'), /immutable/);
  } finally { server.close(); }
});

test('blocks traversal, symlink escape, dotfiles and non-GET', async () => {
  const { server, base } = await setup();
  try {
    for (const p of ['/g/../secret.txt', '/g/demo/1.0.0/..%2f..%2fsecret.txt', '/g/demo/1.0.0/link.txt', '/g/demo/1.0.0/.env', '/secret.txt', '/g/demo/1.0.0/%00']) {
      const r = await fetch(base + p);
      assert.equal(r.status, 404, p);
    }
    const post = await fetch(`${base}/g/demo/1.0.0/index.html`, { method: 'POST' });
    assert.equal(post.status, 405);
  } finally { server.close(); }
});

test('serves imported builds from the extra root, first-party root wins on a clash', async () => {
  const main = await mkdtemp(join(tmpdir(), 'gh-main-'));
  const imported = await mkdtemp(join(tmpdir(), 'gh-imp-'));
  await mkdir(join(main, 'same/1.0.0'), { recursive: true });
  await writeFile(join(main, 'same/1.0.0/index.html'), 'first-party');
  await mkdir(join(imported, 'same/1.0.0'), { recursive: true });
  await writeFile(join(imported, 'same/1.0.0/index.html'), 'imported');
  await mkdir(join(imported, 'other/2.0/assets'), { recursive: true });
  await writeFile(join(imported, 'other/2.0/assets/song.ogg'), 'ogg');
  const server = createGameHost(main, [imported]);
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal(await (await fetch(`${base}/g/same/1.0.0/index.html`)).text(), 'first-party');
    const ogg = await fetch(`${base}/g/other/2.0/assets/song.ogg`);
    assert.equal(ogg.status, 200);
    assert.equal(ogg.headers.get('content-type'), 'audio/ogg');
    // Raw request (fetch() would normalise dot segments): escaping the /g/ tree is impossible.
    const status = await new Promise((ok) => get({ host: '127.0.0.1', port: server.address().port, path: '/g/other/%2e%2e/%2e%2e/%2e%2e/secret.txt' }, (r) => { r.resume(); ok(r.statusCode); }));
    assert.equal(status, 404);
  } finally { server.close(); }
});
