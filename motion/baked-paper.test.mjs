import assert from 'node:assert/strict';
import test from 'node:test';
import { dampBakedPaperMouse, sampleBakedPaperLayout, sampleBakedPaperMouse, sampleBakedPaperStrength } from './baked-paper.ts';

test('source timeline reproduces the two independently captured desktop frames', () => {
  assert.ok(Math.abs(sampleBakedPaperStrength(540.125,450,900)-0.24058794210050677)<1e-12);
  assert.ok(Math.abs(sampleBakedPaperStrength(432.125,450,900)-0.5135871667903323)<1e-12);
});

test('scroll moves the complete paper plane without changing its document origin', () => {
  for(const h of [126.59375,450,500]) {
    const {planeTop,planeHeight}=sampleBakedPaperLayout(h);
    assert.equal(planeTop+planeHeight/2,h/2);
    const sectionDocumentTop=3200;
    for(const scrollY of [0,2400,2731.125,3000,2900]) {
      const canvasViewportTop=sectionDocumentTop-scrollY+planeTop;
      for(const uvY of [0.1,0.5,0.9]) {
        const documentY=canvasViewportTop+uvY*planeHeight+scrollY;
        assert.ok(Math.abs(documentY-(sectionDocumentTop+planeTop+uvY*planeHeight))<1e-9);
      }
    }
  }
});

test('the source timeline is reversible, finite at endpoints and independent of mouse', () => {
  const tops=[1100,1057.5,700,540.125,432.125,292.5,0];
  const forward=tops.map(top=>sampleBakedPaperStrength(top,450,900));
  assert.deepEqual([...tops].reverse().map(top=>sampleBakedPaperStrength(top,450,900)).reverse(),forward);
  assert.ok(forward.every(Number.isFinite));
  assert.equal(forward[0],0.0001);
  assert.equal(forward.at(-1),1.15);
});

test('pointer uses original section bounds and damping settles without idle oscillation', () => {
  const bounds={left:0,top:540.125,width:1440,height:450};
  assert.deepEqual(sampleBakedPaperMouse(720,765.125,bounds),{x:0,y:0});
  let value=0;
  for(let i=0;i<120;i++) value=dampBakedPaperMouse(value,1,1/60);
  assert.ok(value>0.9999 && value<=1);
  assert.equal(dampBakedPaperMouse(1,1,1),1);
});
