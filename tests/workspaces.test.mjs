import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKSPACE_PAGES } from '../src/core/workspaces.mjs';

test('Razer Cut exposes eight dedicated creative pages in workflow order',()=>{
  assert.deepEqual(WORKSPACE_PAGES.map(page=>page.id),['Media','Photo','Cut','Edit','Fusion','Color','Fairlight','Deliver']);
  assert.equal(new Set(WORKSPACE_PAGES.map(page=>page.id)).size,8);
});
test('every workspace page has a display label and description',()=>{
  for(const page of WORKSPACE_PAGES){assert.ok(page.label);assert.ok(page.description);}
});
