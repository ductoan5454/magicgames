import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
