import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExportPlan, clipDuration, findVideoAtTime, formatSRT, parseSRT, sequenceDuration, sortClips, timelineEnd } from '../src/core/timeline.mjs';
const tracks = [
  { clips: [
    { id: 'b', kind: 'video', timelineStart: 4, sourceIn: 2, sourceOut: 7 },
    { id: 'a', kind: 'video', timelineStart: 0, sourceIn: 0, sourceOut: 4 }
  ] }, { clips: [] },
  { clips: [{ id: 'music', kind: 'audio', timelineStart: 1.5, sourceIn: 0, sourceOut: 8, volume: 0.75 }] }
];
test('clip duration uses source in/out points', () => assert.equal(clipDuration({ sourceIn: 2, sourceOut: 7 }), 5));
test('timeline end combines timeline position and clip duration', () => assert.equal(timelineEnd({ timelineStart: 4, duration: 5 }), 9));
test('sequence duration finds furthest clip end across tracks', () => assert.equal(sequenceDuration(tracks), 9.5));
test('clips sort by timeline position', () => assert.deepEqual(sortClips(tracks[0].clips).map(c => c.id), ['a', 'b']));
test('playhead lookup returns the video clip covering that time', () => {
  assert.equal(findVideoAtTime(tracks, 2)?.id, 'a');
  assert.equal(findVideoAtTime(tracks, 6)?.id, 'b');
  assert.equal(findVideoAtTime(tracks, 9), null);
});
test('export plan preserves timeline positions, trims, and audio settings', () => {
  const plan = buildExportPlan(tracks);
  assert.deepEqual(plan.video.map(c => [c.id, c.timelineStart, c.sourceIn, c.sourceOut]), [['a', 0, 0, 4], ['b', 4, 2, 7]]);
  assert.equal(plan.audio[0].timelineStart, 1.5);
  assert.equal(plan.audio[0].volume, 0.75);
  assert.equal(plan.duration, 9.5);
});

test('parses SRT cues into editable caption clips and ignores malformed blocks', () => {
  let id = 0;
  const parsed = parseSRT('\uFEFF1\n00:00:01,250 --> 00:00:03,500\nFirst line\nSecond line\n\nbad block\n\n2\n00:00:04.000 --> 00:00:05.000\nNext', () => 'id-' + (++id));
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].timelineStart, 1.25);
  assert.equal(parsed[0].duration, 2.25);
  assert.equal(parsed[0].text, 'First line\nSecond line');
  assert.equal(parsed[1].timelineStart, 4);
});
test('formats caption clips as ordered SRT cues', () => {
  const output = formatSRT([
    { kind: 'caption', text: 'Second', timelineStart: 2, duration: 1 },
    { kind: 'caption', text: 'First', timelineStart: 0.5, duration: 1.25 }
  ]);
  assert.match(output, /1\n00:00:00,500 --> 00:00:01,750\nFirst/);
  assert.match(output, /2\n00:00:02,000 --> 00:00:03,000\nSecond/);
});
