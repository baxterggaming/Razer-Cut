import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePlan } from '../ai-service/src/index.js';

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
