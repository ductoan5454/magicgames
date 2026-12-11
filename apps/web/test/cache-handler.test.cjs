const test = require('node:test');
const assert = require('node:assert/strict');

// Pretend to be a cluster worker so the handler wires up IPC.
const sent = [];
process.send = (m) => { sent.push(m); return true; };
const CacheHandler = require('../cache-handler.cjs');
const { MSG } = CacheHandler.__test;
const h = new CacheHandler({});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fetchValue = (n) => ({ kind: 'FETCH', data: { body: String(n) }, revalidate: 60 });

test('stores and returns entries with lastModified', async () => {
  await h.set('k1', fetchValue(1), { tags: ['catalog'] });
  const got = await h.get('k1', { kind: 'FETCH', tags: ['catalog'] });
  assert.equal(got.value.data.body, '1');
  assert.equal(typeof got.lastModified, 'number');
});

test('revalidateTag expires tagged entries locally and broadcasts to the other workers', async () => {
  await h.set('k2', fetchValue(2), { tags: ['catalog'] });
  await h.set('k3', fetchValue(3), { tags: ['other'] });
  await sleep(2);
  await h.revalidateTag('catalog', { expire: 0 });
  assert.equal(await h.get('k2', { kind: 'FETCH', tags: ['catalog'] }), null);
  assert.ok(await h.get('k3', { kind: 'FETCH', tags: ['other'] }));
  assert.deepEqual(sent.at(-1).tags, ['catalog']);
  assert.equal(sent.at(-1).type, MSG);
});

test('an invalidation relayed from another worker expires entries here', async () => {
  await h.set('k4', fetchValue(4), { tags: ['catalog'] });
  await sleep(2);
  process.emit('message', { type: MSG, tags: ['catalog'], expireAt: Math.floor(performance.timeOrigin + performance.now()) });
  assert.equal(await h.get('k4', { kind: 'FETCH', tags: ['catalog'] }), null);
});

test('entries written after an invalidation are served', async () => {
  await sleep(2);
  await h.set('k5', fetchValue(5), { tags: ['catalog'] });
  assert.ok(await h.get('k5', { kind: 'FETCH', tags: ['catalog'] }));
});

test('page entries are indexed by their x-next-cache-tags header', async () => {
  await h.set('p1', { kind: 'APP_PAGE', html: 'x', headers: { 'x-next-cache-tags': 'page-tag,_N_T_/x' } }, {});
  await sleep(2);
  await h.revalidateTag(['page-tag'], { expire: 0 });
  assert.equal(await h.get('p1', { kind: 'APP_PAGE' }), null);
});

test('ignores malformed IPC messages', async () => {
  await h.set('k6', fetchValue(6), { tags: ['catalog'] });
  process.emit('message', { type: MSG, tags: 'catalog', expireAt: Date.now() });
  process.emit('message', { type: 'other', tags: ['catalog'], expireAt: Date.now() + 1 });
  assert.ok(await h.get('k6', { kind: 'FETCH', tags: ['catalog'] }));
});
