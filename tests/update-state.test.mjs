import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createUpdateState } = require('../electron/update-state.cjs');
test('update state retains status and returns isolated snapshots', () => {
  const state = createUpdateState();
  assert.deepEqual(state.get(), { status: 'idle' });
  const available = state.set({ status: 'available', version: '0.5.2' });
  assert.deepEqual(available, { status: 'available', version: '0.5.2' });
  available.status = 'corrupted';
  assert.equal(state.get().status, 'available');
  assert.deepEqual(state.set({ status: 'download-progress', percent: 45 }), { status: 'download-progress', version: '0.5.2', percent: 45 });
});
test('update state rejects invalid updates', () => {
  const state = createUpdateState();
  assert.throws(() => state.set({}), /status is required/);
  assert.throws(() => state.set(null), /status is required/);
});
