import test from 'node:test';
import assert from 'node:assert/strict';
import bugReport from '../electron/bug-report.cjs';

test('bug report draft includes user details and safe runtime diagnostics', () => {
  const body = bugReport.createBugReportBody({
    description: 'Export freezes',
    steps: '1. Import a clip\n2. Export',
    expected: 'MP4 is saved',
    actual: 'Export remains at 0%',
    workspace: 'Deliver / Export',
    clipCount: 3,
    trackCount: 4,
    mediaCount: 5
  }, { appVersion: '0.5.1', platform: 'win32', architecture: 'x64' });
  assert.match(body, /Export freezes/);
  assert.match(body, /1\. Import a clip\n2\. Export/);
  assert.match(body, /Expected behavior\nMP4 is saved/);
  assert.match(body, /platform: win32/);
  assert.match(body, /clipCount: 3/);
  assert.match(body, /No project files, media, file paths, or private tokens/);
});

test('bug report fields are length-limited and diagnostic counts are bounded', () => {
  const body = bugReport.createBugReportBody({
    description: 'x'.repeat(3000),
    steps: 's'.repeat(2000),
    expected: 'e'.repeat(1000),
    actual: 'a'.repeat(1000),
    clipCount: 1e12,
    trackCount: -5,
    mediaCount: 'not-a-number'
  }, {});
  const description = body.match(/## What happened\?\n([\s\S]*?)\n\n## Steps to reproduce/)[1];
  assert.equal(description.length, 1800);
  assert.match(body, /clipCount: 100000/);
  assert.match(body, /trackCount: 0/);
  assert.match(body, /mediaCount: 0/);
});
