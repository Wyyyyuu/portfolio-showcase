import test from 'node:test';
import assert from 'node:assert/strict';
import { footerFoldTarget, sampleFooterDirection, sampleFooterFold, FOOTER_FOLD_DURATION_MS } from './footer-sticker.ts';

test('footer direction folds downward and flattens upward without reacting to 2px noise', () => {
  assert.equal(footerFoldTarget(1),1);
  assert.equal(footerFoldTarget(-1),0);
  assert.deepEqual(sampleFooterDirection(100,98,1),{anchor:100,direction:1});
  assert.equal(sampleFooterDirection(100,97.9,1).direction,-1);
});
test('footer folding reverses continuously and settles at either endpoint', () => {
  const mid=sampleFooterFold(0,1,180);
  assert.ok(mid>0 && mid<1);
  assert.equal(sampleFooterFold(mid,0,0),mid);
  assert.ok(sampleFooterFold(mid,0,16)<mid);
  assert.equal(sampleFooterFold(mid,0,FOOTER_FOLD_DURATION_MS),0);
  assert.equal(sampleFooterFold(0,1,FOOTER_FOLD_DURATION_MS),1);
});
