const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchAssetWithRetry, retryAfterMs } = require('../electron/asset-download.cjs');

function response(status, retryAfter = null) {
  return { ok: status >= 200 && status < 300, status, headers: { get: key => key === 'retry-after' ? retryAfter : null } };
}

test('retries a 429 response and succeeds when the source recovers', async () => {
  const statuses = [429, 200];
  const delays = [];
  const result = await fetchAssetWithRetry('https://commons.wikimedia.org/example.jpg', {
    fetchImpl: async () => response(statuses.shift()),
    wait: async ms => delays.push(ms)
  });
  assert.equal(result.status, 200);
  assert.deepEqual(delays, [1000]);
});

test('honors Retry-After on rate-limited asset responses', async () => {
  const delays = [];
  const statuses = [429, 200];
  await fetchAssetWithRetry('https://commons.wikimedia.org/example.jpg', {
    fetchImpl: async () => response(statuses.shift(), '2'),
    wait: async ms => delays.push(ms)
  });
  assert.deepEqual(delays, [2000]);
});

test('returns a clear message after repeated 429 responses', async () => {
  await assert.rejects(
    fetchAssetWithRetry('https://commons.wikimedia.org/example.jpg', {
      fetchImpl: async () => response(429),
      wait: async () => {},
      maxRetries: 2
    }),
    /temporarily rate-limiting/
  );
});

test('does not retry permanent download errors', async () => {
  let calls = 0;
  await assert.rejects(
    fetchAssetWithRetry('https://commons.wikimedia.org/example.jpg', {
      fetchImpl: async () => { calls++; return response(404); },
      wait: async () => {}
    }),
    /asset \(404\)/
  );
  assert.equal(calls, 1);
});

test('parses and caps Retry-After values', () => {
  assert.equal(retryAfterMs('2'), 2000);
  assert.equal(retryAfterMs('60'), 30000);
  assert.equal(retryAfterMs(null), null);
});
