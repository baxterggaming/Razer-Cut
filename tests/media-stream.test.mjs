import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createMediaResponse } = require('../electron/media-stream.cjs');

test('local media stream supports byte-range requests for timeline seeking', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'razer-media-stream-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'preview.mp4');
  const bytes = Buffer.from('0123456789');
  await fs.writeFile(file, bytes);

  const response = createMediaResponse(new Request('http://rcmedia.test/source', {
    headers: { Range: 'bytes=2-5' }
  }), file);

  assert.equal(response.status, 206);
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('content-type'), 'video/mp4');
  assert.equal(response.headers.get('content-range'), 'bytes 2-5/10');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes.subarray(2, 6));
});

test('local media stream supports suffix ranges and HEAD requests', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'razer-media-stream-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'preview.mp4');
  await fs.writeFile(file, '0123456789');

  const suffix = createMediaResponse(new Request('http://rcmedia.test/source', {
    headers: { Range: 'bytes=-3' }
  }), file);
  assert.equal(suffix.status, 206);
  assert.equal(suffix.headers.get('content-range'), 'bytes 7-9/10');
  assert.equal(await suffix.text(), '789');

  const head = createMediaResponse(new Request('http://rcmedia.test/source', { method: 'HEAD' }), file);
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), '10');
});

test('local media stream rejects invalid ranges and missing files', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'razer-media-stream-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'preview.mp4');
  await fs.writeFile(file, '0123456789');

  const invalid = createMediaResponse(new Request('http://rcmedia.test/source', {
    headers: { Range: 'bytes=20-30' }
  }), file);
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get('content-range'), 'bytes */10');

  const missing = createMediaResponse(new Request('http://rcmedia.test/source'), path.join(dir, 'missing.mp4'));
  assert.equal(missing.status, 404);
});
