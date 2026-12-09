import test from 'node:test';
import assert from 'node:assert/strict';
import { getAIEditOptions } from '../src/core/ai-request.mjs';

test('AI Edit mode creates a rough cut from imported footage before a timeline exists', () => {
  assert.deepEqual(getAIEditOptions({ mode: 'AI Edit', hasTimelineVideo: false, text: 'Make an edit from my gameplay footage' }), {
    task: 'rough_cut', aspectRatio: '16:9', targetDurationSeconds: null
  });
});

test('asking for a YouTube Short automatically selects a vertical rough cut from any workspace', () => {
  assert.deepEqual(getAIEditOptions({ mode: 'Hand Edit', workspace: 'Edit', exportAspectRatio: '16:9', hasTimelineVideo: true, text: 'Make this a YouTube Short' }), {
    task: 'rough_cut', aspectRatio: '9:16', targetDurationSeconds: 45
  });
});

test('Shorts workspace rebuilds the existing sequence for vertical output', () => {
  assert.deepEqual(getAIEditOptions({ mode: 'Hand Edit', workspace: 'Shorts', hasTimelineVideo: true, text: 'Create a highlight montage' }), {
    task: 'rough_cut', aspectRatio: '9:16', targetDurationSeconds: 45
  });
});

test('ordinary follow-up edits keep the existing timeline instead of rebuilding it', () => {
  assert.deepEqual(getAIEditOptions({ mode: 'AI Edit', workspace: 'Edit', hasTimelineVideo: true, text: 'Trim the pause at the start' }), {
    task: 'assistant_command', aspectRatio: '16:9', targetDurationSeconds: null
  });
});

test('AI respects requested seconds and minutes, capped at three minutes', () => {
  assert.equal(getAIEditOptions({ text: 'Make a YouTube Short, 30 seconds', hasTimelineVideo: true }).targetDurationSeconds, 30);
  assert.equal(getAIEditOptions({ text: 'Make a YouTube Short, 2 minutes', hasTimelineVideo: true }).targetDurationSeconds, 120);
  assert.equal(getAIEditOptions({ text: 'Make a YouTube Short, 5 minutes', hasTimelineVideo: true }).targetDurationSeconds, 180);
});

test('replaying an AI request preserves its original task and aspect ratio', () => {
  assert.deepEqual(getAIEditOptions({ mode: 'Hand Edit', workspace: 'Edit', text: 'Redo', hasTimelineVideo: true, saved: { task: 'rough_cut', aspectRatio: '9:16' } }), {
    task: 'rough_cut', aspectRatio: '9:16', targetDurationSeconds: 45
  });
});
