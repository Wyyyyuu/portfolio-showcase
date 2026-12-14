import assert from 'node:assert/strict';
import test from 'node:test';
import { PAPER_SWING_LIMIT, paperGust, stepPaperBend, stepPaperSwing } from './pinned-paper.ts';

test('released paper overshoots gently then comes to rest', () => {
  let state = { angle: 1.8, velocity: 7, target: 0 }, reversed = false;
  for (let i = 0; i < 360; i++) {
    state = stepPaperSwing(state, 1 / 60);
    if (state.angle < 0) reversed = true;
  }
  assert(reversed);
  assert.equal(state.angle, 0);
  assert.equal(state.velocity, 0);
});
test('rapid reversing input and long frames cannot fling paper off the pin', () => {
  let state = { angle: 0, velocity: 0, target: 0 };
  for (let i = 0; i < 500; i++) {
    state.target = i % 2 ? 40 : -40;
    state.velocity += i % 2 ? 18 : -18;
    state = stepPaperSwing(state, i % 3 ? .016 : 3);
    assert(Number.isFinite(state.angle));
    assert(Math.abs(state.angle) <= PAPER_SWING_LIMIT);
  }
});
test('60Hz and 120Hz simulations settle to the same pose', () => {
  const simulate = hz => {
    let state = { angle: 0, velocity: 4, target: 1.5 };
    for (let i = 0; i < 3 * hz; i++) state = stepPaperSwing(state, 1 / hz);
    return state;
  };
  assert(Math.abs(simulate(60).angle - simulate(120).angle) < .01);
  assert.equal(simulate(60).angle, 1.5);
});

test('a passing cursor affects nearby paper without being directly over it', () => {
  const nearby = paperGust(20, 900, 120, 300);
  assert(nearby > .1);
  assert(nearby > paperGust(20, 900, 600, 300));
  assert(paperGust(20, 1600, 120, 300) > paperGust(20, 100, 120, 300));
  assert.equal(paperGust(0, 900, 0, 300), 0);
});
test('free paper edges lift within bounds and settle when a gust passes', () => {
  let state = {angle:0,velocity:0,target:7};
  for(let i=0;i<60;i++) {
    state=stepPaperBend(state,1/60);
    assert(state.angle>=0&&state.angle<=9);
  }
  assert(state.angle>2);
  state.target=0;
  for(let i=0;i<480;i++) state=stepPaperBend(state,1/60);
  assert.equal(state.angle,0);assert.equal(state.velocity,0);
});
