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
  ] }, () => 'id-' + (++id), { allowPrimaryVideo: true, allowCaptions: true });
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

test('AI can create styled title overlays and simple fade transitions', () => {
  let id = 0;
  const base = tracks.map((track, i) => ({ ...track, clips: i === 0 ? [{ clipId: 'clip-1', kind: 'video', timelineStart: 0, start: 0, end: 10, duration: 10 }] : [] }));
  const result = applyAIPlan(base, media, { operations: [
    { type: 'caption', text: 'MATCH POINT', timelineStart: 1, duration: 3, fontSize: 72, color: '#ffffff', backgroundColor: '#000000', backgroundOpacity: 0.6, fontFamily: 'Impact', bold: true, align: 'center', positionY: 78, outline: 5 },
    { type: 'fade', clipId: 'clip-1', fadeIn: 0.8, fadeOut: 1.2 }
  ] }, () => 'new-' + (++id), { allowCaptions: true });
  assert.equal(result[3].clips[0].text, 'MATCH POINT');
  assert.equal(result[3].clips[0].fontSize, 72);
  assert.equal(result[3].clips[0].fontFamily, 'Impact');
  assert.equal(result[0].clips[0].fadeIn, 0.8);
  assert.equal(result[0].clips[0].fadeOut, 1.2);
});

test('AI can add a positioned semi-transparent visual overlay', () => {
  const result = applyAIPlan(tracks, [{ id: 'image-1', kind: 'image', name: 'logo.png', duration: 5 }], { operations: [
    { type: 'add_clip', mediaId: 'image-1', track: 'overlay', timelineStart: 2, sourceStart: 0, sourceEnd: 5, scale: 0.5, opacity: 0.8, x: 20, y: -10 }
  ] }, undefined, { allowOverlays: true });
  assert.equal(result[1].clips[0].scale, 0.5);
  assert.equal(result[1].clips[0].opacity, 0.8);
  assert.equal(result[1].clips[0].x, 20);
  assert.equal(result[1].clips[0].y, -10);
});

test('AI can trim the start or end of an existing timeline clip', () => {
  const base = tracks.map((track, i) => ({ ...track, clips: i === 0 ? [{ clipId: 'clip-trim', kind: 'video', start: 2, end: 12, timelineStart: 3, duration: 10 }] : [] }));
  const result = applyAIPlan(base, media, { operations: [
    { type: 'trim_clip', clipId: 'clip-trim', edge: 'start', timelineTime: 5 },
    { type: 'trim_clip', clipId: 'clip-trim', edge: 'end', timelineTime: 11 }
  ] });
  assert.equal(result[0].clips[0].timelineStart, 5);
  assert.equal(result[0].clips[0].duration, 6);
  assert.equal(result[0].clips[0].start, 4);
  assert.equal(result[0].clips[0].end, 10);
});

test('AI can split an existing video clip at the requested sequence time', () => {
  const base = tracks.map((track, i) => ({ ...track, clips: i === 0 ? [{ clipId: 'clip-split', kind: 'video', start: 1, end: 11, timelineStart: 2, duration: 10 }] : [] }));
  let id = 0;
  const result = applyAIPlan(base, media, { operations: [
    { type: 'split_clip', clipId: 'clip-split', timelineTime: 6 }
  ] }, () => 'split-' + (++id));
  assert.equal(result[0].clips.length, 2);
  assert.deepEqual(result[0].clips.map(c => [c.timelineStart, c.duration, c.start, c.end]), [[2, 4, 1, 5], [6, 6, 5, 11]]);
});

test('AI trim and split reject points outside the clip', () => {
  const base = tracks.map((track, i) => ({ ...track, clips: i === 0 ? [{ clipId: 'clip-bounds', kind: 'video', start: 0, end: 5, timelineStart: 2, duration: 5 }] : [] }));
  assert.throws(() => applyAIPlan(base, media, { operations: [
    { type: 'trim_clip', clipId: 'clip-bounds', edge: 'start', timelineTime: 2 }
  ] }), /inside the selected clip/);
  assert.throws(() => applyAIPlan(base, media, { operations: [
    { type: 'split_clip', clipId: 'clip-bounds', timelineTime: 7 }
  ] }), /inside the selected clip/);
});


test('AI cannot add captions or visual overlays without explicit permission', () => {
  assert.throws(() => validateAIPlan({ operations: [
    { type: 'caption', text: 'Unexpected title', timelineStart: 0, duration: 2 }
  ] }, media), /did not ask for/);
  assert.throws(() => validateAIPlan({ operations: [
    { type: 'add_clip', mediaId: 'image-1', track: 'overlay', timelineStart: 0, sourceStart: 0, sourceEnd: 2 }
  ] }, [{ id: 'image-1', kind: 'image', duration: 5 }]), /did not ask for/);
});
