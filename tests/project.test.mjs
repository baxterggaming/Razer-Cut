import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { validateProjectData } = require('../electron/project.cjs');

const validProject = () => ({
  format: 'RazerCutProject',
  version: 1,
  videos: [{ id: 'media-1', kind: 'video', path: '/tmp/source.mp4' }],
  tracks: [{ name: 'V1', clips: [{ id: 'media-1', clipId: 'clip-1', kind: 'video', timelineStart: 0, duration: 5 }] }]
});

test('accepts a valid Razer Cut project', () => {
  const project = validProject();
  assert.equal(validateProjectData(project), project);
});

test('rejects unknown project formats and malformed tracks', () => {
  assert.throws(() => validateProjectData({ format: 'other', tracks: [] }), /valid Razer Cut project/);
  assert.throws(() => validateProjectData({ format: 'RazerCutProject', tracks: [{ clips: null }] }), /invalid clip data/);
});

test('rejects unsupported clip kinds and missing media identifiers', () => {
  const badClip = validProject();
  badClip.tracks[0].clips[0].kind = 'executable';
  assert.throws(() => validateProjectData(badClip), /unsupported media type/);
  const badMedia = validProject();
  badMedia.videos[0].id = null;
  assert.throws(() => validateProjectData(badMedia), /missing its identifier/);
});

test('enforces track and clip-count limits', () => {
  assert.throws(() => validateProjectData({ format: 'RazerCutProject', tracks: Array.from({ length: 33 }, () => ({ clips: [] })) }), /track data/);
  const manyClips = validProject();
  manyClips.tracks = [{ clips: Array.from({ length: 100001 }, () => ({ kind: 'caption' })) }];
  assert.throws(() => validateProjectData(manyClips), /too many timeline clips/);
});
