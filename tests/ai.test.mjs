import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAIPlan, validateAIPlan } from '../src/core/ai.mjs';

const tracks = [
  { name: 'V1', clips: [] }, { name: 'V2', clips: [] },
  { name: 'A1', clips: [] }, { name: 'SUB', clips: [] }
];
const media = [{ id: 'video-1', kind: 'video', name: 'gameplay.mp4', duration: 20 }];

test('validates AI timeline operations and rejects unknown media', () => {
  assert.doesNotThrow(() => validateAIPlan({ operations: [{ type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 0, sourceStart: 0, sourceEnd: 8 }] }, media));
  assert.throws(() => validateAIPlan({ operations: [{ type: 'add_clip', mediaId: 'missing', track: 'video', timelineStart: 0, sourceEnd: 8 }] }, media), /Media Pool/);
});

test('applies AI rough-cut clips and synchronized caption clips', () => {
  let id = 0;
  const result = applyAIPlan(tracks, media, { operations: [
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 2, sourceStart: 1, sourceEnd: 6 },
    { type: 'caption', text: 'Hello world', timelineStart: 2, duration: 2 }
  ] }, () => 'id-' + (++id));
  assert.equal(result[0].clips[0].timelineStart, 2);
  assert.equal(result[0].clips[0].duration, 5);
  assert.equal(result[3].clips[0].text, 'Hello world');
  assert.equal(tracks[0].clips.length, 0);
});

test('applies AI color and move operations without treating null values as zero', () => {
  const base = tracks.map((track, i) => ({ ...track, clips: i === 0 ? [{ clipId: 'clip-1', timelineStart: 0, color: { saturation: 1 } }] : [] }));
  const result = applyAIPlan(base, media, { operations: [
    { type: 'color', clipId: 'clip-1', brightness: 0.1, contrast: 1.2, saturation: null },
    { type: 'move_clip', clipId: 'clip-1', timelineStart: 4 }
  ] });
  assert.equal(result[0].clips[0].timelineStart, 4);
  assert.equal(result[0].clips[0].color.brightness, 0.1);
  assert.equal(result[0].clips[0].color.contrast, 1.2);
  assert.equal(result[0].clips[0].color.saturation, 1);
});

test('rejects AI clips that exceed known source duration or use an incompatible track', () => {
  assert.throws(() => validateAIPlan({ operations: [{ type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 0, sourceStart: 0, sourceEnd: 21 }] }, media), /source media duration/);
  assert.throws(() => validateAIPlan({ operations: [{ type: 'add_clip', mediaId: 'video-1', track: 'audio', timelineStart: 0, sourceStart: 0, sourceEnd: 8 }] }, media), /video or overlay/);
});

test('rejects overlapping AI edits on the primary video track', () => {
  const existing = tracks.map((track, i) => ({ ...track, clips: i === 0 ? [{ id: 'video-1', clipId: 'existing', kind: 'video', timelineStart: 0, start: 0, end: 5, duration: 5 }] : [] }));
  assert.throws(() => applyAIPlan(existing, media, { operations: [{ type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 3, sourceStart: 0, sourceEnd: 4 }] }), /overlaps primary video clips/);
});
