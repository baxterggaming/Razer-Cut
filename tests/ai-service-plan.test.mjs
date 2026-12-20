import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePlan, parseModelPlanWithRetry, normalizeTargetDuration, buildAutoCaptionOperations } from '../ai-service/src/index.js';

test('AI service preserves valid trim and split operations for existing clips', () => {
  const plan = {
    message: 'Tightened the edit and added a cut.',
    operations: [
      { type: 'trim_clip', clipId: 'clip-1', edge: 'start', timelineTime: 2.5 },
      { type: 'split_clip', clipId: 'clip-1', timelineTime: 5 }
    ],
    brollSuggestions: []
  };
  const result = validatePlan(plan, new Set(), new Set(['clip-1']), new Map());
  assert.deepEqual(result.operations, [
    { type: 'trim_clip', clipId: 'clip-1', edge: 'start', timelineTime: 2.5 },
    { type: 'split_clip', clipId: 'clip-1', timelineTime: 5 }
  ]);
});

test('AI service rejects trim and split operations that reference missing clips', () => {
  const plan = {
    message: 'Attempted an edit.',
    operations: [
      { type: 'trim_clip', clipId: 'missing', edge: 'end', timelineTime: 8 },
      { type: 'split_clip', clipId: 'missing', timelineTime: 4 }
    ],
    brollSuggestions: []
  };
  const result = validatePlan(plan, new Set(), new Set(['clip-1']), new Map());
  assert.deepEqual(result.operations, []);
});


test('AI service rejects captions and visual overlays unless explicitly permitted', () => {
  const media = new Map([['image-1', { id: 'image-1', kind: 'image', duration: 5 }]]);
  const plan = { message: 'Decorated the edit.', operations: [
    { type: 'caption', text: 'UNREQUESTED TITLE', timelineStart: 0, duration: 3 },
    { type: 'add_clip', mediaId: 'image-1', track: 'overlay', timelineStart: 0, sourceStart: 0, sourceEnd: 5 }
  ], brollSuggestions: [] };
  const blocked = validatePlan(plan, new Set(['image-1']), new Set(), media);
  assert.deepEqual(blocked.operations, []);
  const allowed = validatePlan(plan, new Set(['image-1']), new Set(), media, { allowCaptions: true, allowOverlays: true });
  assert.equal(allowed.operations.length, 2);
});

test('AI service rejects new primary timeline clips during assistant commands', () => {
  const media = new Map([['video-1', { id: 'video-1', kind: 'video', duration: 10 }]]);
  const plan = { message: 'Added a clip.', operations: [
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 0, sourceStart: 0, sourceEnd: 5 }
  ], brollSuggestions: [] };
  const result = validatePlan(plan, new Set(['video-1']), new Set(), media, { allowPrimaryVideo: false });
  assert.deepEqual(result.operations, []);
});


test('AI rough-cut segments are placed consecutively instead of trusting model timeline positions', () => {
  const media = new Map([['video-1', { id: 'video-1', kind: 'video', duration: 20 }]]);
  const plan = { message: 'Built a rough cut.', operations: [
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 900, sourceStart: 0, sourceEnd: 4 },
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 1800, sourceStart: 4, sourceEnd: 9 }
  ], brollSuggestions: [] };
  const result = validatePlan(plan, new Set(['video-1']), new Set(), media, { allowPrimaryVideo: true });
  assert.deepEqual(result.operations.map(op => op.timelineStart), [0, 4]);
});

test('AI rough-cut rejects repeated source ranges from the same video', () => {
  const media = new Map([['video-1', { id: 'video-1', kind: 'video', duration: 20 }]]);
  const plan = { message: 'Repeated the same footage.', operations: [
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 0, sourceStart: 0, sourceEnd: 8 },
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 8, sourceStart: 4, sourceEnd: 12 }
  ], brollSuggestions: [] };
  const result = validatePlan(plan, new Set(['video-1']), new Set(), media, { allowPrimaryVideo: true });
  assert.equal(result.operations.length, 1);
});


test('AI service retries malformed or incomplete model JSON once using strict structured output', async () => {
  let calls = 0;
  const expected = { message: 'Built a real cut.', operations: [], brollSuggestions: [] };
  const env = { AI: { run: async (model, input) => {
    calls += 1;
    assert.equal(model, '@cf/google/gemma-4-26b-a4b-it');
    assert.equal(input.response_format.type, 'json_object');
    return { response: JSON.stringify(expected) };
  } } };
  const result = await parseModelPlanWithRetry(env, 'Create a short edit.', { response: 'not valid JSON' });
  assert.deepEqual(result, expected);
  assert.equal(calls, 1);
});

test('AI service does not spend a retry when the first structured plan is valid', async () => {
  const expected = { message: 'Plan ready.', operations: [], brollSuggestions: [] };
  const env = { AI: { run: async () => { throw new Error('Should not retry a valid plan'); } } };
  assert.deepEqual(await parseModelPlanWithRetry(env, 'Create a short edit.', { response: JSON.stringify(expected) }), expected);
});


test('AI service leaves an unspecified target duration unset and clamps explicit lengths', () => {
  assert.equal(normalizeTargetDuration(null), null);
  assert.equal(normalizeTargetDuration(undefined), null);
  assert.equal(normalizeTargetDuration(45), 45);
  assert.equal(normalizeTargetDuration(300), 180);
  assert.equal(normalizeTargetDuration(3), 10);
});


test('automatic captions are clipped to selected source ranges and remapped to timeline time', () => {
  const operations = [
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 0, sourceStart: 10, sourceEnd: 20 },
    { type: 'add_clip', mediaId: 'video-1', track: 'video', timelineStart: 10, sourceStart: 30, sourceEnd: 40 }
  ];
  const captions = buildAutoCaptionOperations(operations, [{
    mediaId: 'video-1',
    segments: [
      { start: 8, end: 12, text: 'Earlier words that should be clipped' },
      { start: 13, end: 16, text: 'This is the selected spoken moment' },
      { start: 34, end: 37, text: 'This belongs to the second selected moment' },
      { start: 42, end: 44, text: 'Outside the selected source range' }
    ]
  }]);
  assert.equal(captions.length, 2);
  assert.equal(captions[0].timelineStart, 3);
  assert.equal(captions[1].timelineStart, 14);
  assert.equal(captions[0].text, 'This is the selected spoken moment');
  assert.equal(captions[1].text, 'This belongs to the second selected moment');
});


test('automatic captions split long speech into short readable chunks', () => {
  const captions = buildAutoCaptionOperations([
    { type: 'add_clip', mediaId: 'video-2', track: 'video', timelineStart: 0, sourceStart: 0, sourceEnd: 8 }
  ], [{
    mediaId: 'video-2',
    segments: [{ start: 1, end: 5, text: 'One two three four five six seven eight nine ten' }]
  }]);
  assert.equal(captions.length, 2);
  assert.equal(captions[0].text, 'One two three four five six seven');
  assert.equal(captions[1].text, 'eight nine ten');
  assert.ok(captions[1].timelineStart > captions[0].timelineStart);
});
