import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../src/ui/styles.css', import.meta.url), 'utf8');

test('responsive layout does not enforce a desktop minimum width', () => {
  assert.match(css, /body\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.app-shell\s*\{[^}]*min-width:\s*0/);
});

test('top toolbar wraps instead of clipping its controls', () => {
  assert.match(css, /\.top-actions\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.top-actions\s*\{[^}]*overflow:\s*visible/);
  assert.match(css, /\.titlebar\s*\.top-actions\s*\{[^}]*flex:\s*1 0 100%/);
});

test('workspace tabs and timeline actions remain reachable at constrained sizes', () => {
  assert.match(css, /\.workspace-nav-top\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.timeline-actions\s*\{[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.timeline-actions\s*\{[^}]*overflow:\s*visible/);
});

test('inspector and preview receive responsive widths', () => {
  assert.match(css, /@media\s*\(max-width:\s*1180px\)/);
  assert.match(css, /@media\s*\(max-width:\s*1000px\)/);
  assert.match(css, /\.center-panel>\.preview\s*\{[^}]*margin-right:\s*202px/);
});
