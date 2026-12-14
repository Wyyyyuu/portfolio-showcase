import assert from "node:assert/strict";
import test from "node:test";
import { HERO_INTRO_DURATION_MS, advanceHeroIntroElapsed, heroIntroPlaybackProgress, heroPortraitLayout, isHeadTearSectionOpen, sampleHeadPeelPose, sampleHeadPeelStrip, sampleHeadTearContour, sampleHeadTearEdge, sampleHeadTearFront, sampleHeadTearStage, sampleHeroIntro, sampleHeroPortraitPlacement, shouldPlayHeroIntro } from "./hero-intro.ts";

test("desktop portrait starts small in the center and retains its final framing", () => {
  const layout = heroPortraitLayout(1440, 900);
  assert.equal(layout.finalHeight, 1395 * 0.88);
  assert.ok(Math.abs(layout.finalTop + 21.6) < 0.001);
  assert.equal(layout.introScale, 1 / 3);
  assert.equal(layout.introTop + layout.finalHeight * layout.introScale / 2, 450);
  assert.ok(Math.abs(layout.finalTop + layout.finalHeight - 1206) < 0.001);
});

test("mobile portrait uses the compact centered frame so the whole face fits the first viewport", () => {
  const layout = heroPortraitLayout(390, 844);
  assert.equal(layout.finalHeight, 390 * 0.98);
  assert.equal(layout.finalTop, 844 * 0.15);
  assert.ok(layout.finalTop > 70, "portrait stays below the 70px mobile title");
  assert.ok(layout.finalTop + layout.finalHeight < 844 * 0.61, "portrait frame clears the carousel label below the face");
  assert.equal(layout.introScale, 2 / 3);
  assert.equal(layout.introTop + layout.finalHeight * layout.introScale / 2, 422);
});

test("portrait zooms in with eased perspective and reaches the exact final placement", () => {
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 568]]) {
    const layout = heroPortraitLayout(width, height);
    const samples = [0, 0.25, 0.5, 0.75, 1].map((progress) => sampleHeroPortraitPlacement(layout, progress));
    assert.deepEqual(samples[0], { top: layout.introTop, scale: layout.introScale });
    assert.deepEqual(samples[4], { top: layout.finalTop, scale: 1 });
    assert.ok(samples.every(({ scale }, index) => index === 0 || scale > samples[index - 1].scale));
    assert.ok(Math.abs(samples[2].scale - 2 / (1 / layout.introScale + 1)) < 0.000001);
  }
});

test("tablet portrait shrinks from its width limit and keeps its lower edge anchored", () => {
  const layout = heroPortraitLayout(768, 1024);
  const originalHeight = 768 * 1.4 * (1278 / 1230);
  const originalTop = 1024 * 0.51 - originalHeight * 0.43;
  assert.ok(layout.finalHeight < 1024 * 1.55);
  assert.ok(Math.abs(layout.finalTop + layout.finalHeight - (originalTop + originalHeight)) < 0.000001);
  assert.ok(Math.abs(layout.finalHeight / (768 * 1.4) - 0.88 * (1278 / 1230)) < 0.000001);
});

test("the paper unroll overlaps the zoom and the head tear finishes before the title appears", () => {
  const timings = Array.from({ length: Math.ceil(HERO_INTRO_DURATION_MS / 16) + 1 }, (_, index) => index * 16);
  const sample = (ms) => sampleHeroIntro(heroIntroPlaybackProgress(ms));
  assert.deepEqual([...new Set(timings.map(ms => sample(ms).phase))], ["face", "name", "tear", "objects", "complete"]);
  assert.equal(sampleHeroIntro(Number.NaN).progress, 0);
  assert.equal(sample(-2).face, 0);
  assert.equal(sample(110).face, 1);
  assert.equal(sample(300).portrait, 0);
  assert.ok(sample(900).unroll > 0 && sample(900).unroll < 1);
  assert.ok(sample(900).portrait > 0 && sample(900).portrait < 1);
  assert.equal(sample(1550).unroll, 1);
  assert.equal(sample(1650).portrait, 0.5);
  assert.ok(sample(2379).portrait < 1);
  assert.equal(sample(2380).portrait, 1);
  assert.equal(sample(2380).headTear, 0);
  assert.ok(sample(2381).headTear > 0);
  assert.ok(Math.abs(sample(2880).headTear - 0.5) < 1e-12);
  assert.ok(timings.every(ms => sample(ms).title === 0 || sample(ms).headTear === 1));
  assert.ok(sample(3379).headTear < 1);
  assert.equal(sample(3380).headTear, 1);
  assert.equal(sample(3380).title, 0);
  assert.ok(sample(3500).title > 0 && sample(3500).title < 1);
  assert.equal(sample(HERO_INTRO_DURATION_MS).title, 1);
  assert.equal(sample(HERO_INTRO_DURATION_MS).phase, "complete");
});

test("a slow frame advances the tear by real time and paints the open sticker before the title", () => {
  const start = advanceHeroIntroElapsed(2350, 200);
  assert.equal(start, 2380);
  assert.equal(advanceHeroIntroElapsed(start, 300), 2680);
  const open = advanceHeroIntroElapsed(start, 1000);
  assert.equal(open, 3380);
  assert.equal(sampleHeroIntro(heroIntroPlaybackProgress(open)).title, 0);
  assert.equal(sampleHeroIntro(heroIntroPlaybackProgress(advanceHeroIntroElapsed(open, 1000))).title, 0);
});

test("entrance plays only for a fresh top-level page entry", () => {
  const atTop = { hash: "", scrollY: 0, navigationType: "reload", reducedMotion: false };
  assert.equal(shouldPlayHeroIntro(atTop), true);
  assert.equal(shouldPlayHeroIntro({ ...atTop, hash: "#interests" }), false);
  assert.equal(shouldPlayHeroIntro({ ...atTop, scrollY: 240 }), false);
  assert.equal(shouldPlayHeroIntro({ ...atTop, navigationType: "back_forward" }), false);
  assert.equal(shouldPlayHeroIntro({ ...atTop, reducedMotion: true }), false);
});

test("head tear cut stays fixed while its diagonal front advances left to right", () => {
  const atStart = sampleHeadTearEdge(0.5, 1400, 1300, 0);
  assert.equal(atStart, sampleHeadTearEdge(0.5, 1400, 1300, 1));
  assert.equal(sampleHeadTearEdge(0.5, 0, 1300, 1), 0.57);
  assert.equal(sampleHeadTearEdge(Number.NaN, 1400, 1300, 1), 0.57);
  assert.equal(sampleHeadTearFront(0), -0.03);
  assert.equal(sampleHeadTearFront(1), 1.42);
  assert.ok(isHeadTearSectionOpen(0.1, 0.25));
  assert.equal(isHeadTearSectionOpen(0.1, 0.25, 0.1), false);
  assert.equal(isHeadTearSectionOpen(0.5, 0.25), false);
  assert.ok(isHeadTearSectionOpen(0.99, 1));
  assert.deepEqual([0, 0.1, 0.5, 0.8, 1].map(sampleHeadTearStage), ["closed", "left", "middle", "right", "open"]);
});

test("head tear contour forms a shallow U with raised side ends", () => {
  const left = sampleHeadTearContour(0);
  const visibleLeft = sampleHeadTearContour(0.15);
  const nearLeft = sampleHeadTearContour(0.2);
  const middle = sampleHeadTearContour(0.5);
  const nearRight = sampleHeadTearContour(0.8);
  const visibleRight = sampleHeadTearContour(0.85);
  const right = sampleHeadTearContour(1);

  assert.ok(left > middle);
  assert.ok(right > middle);
  assert.ok(visibleLeft > middle);
  assert.ok(visibleRight > middle);
  assert.equal(left, right);
  assert.ok(nearLeft < left && nearLeft > middle);
  assert.ok(nearRight < right && nearRight > middle);
});

test("the crease leaves attached material in place and detaches the curled paper smoothly", () => {
  const front = 280;
  const slope = 0.4;
  const radius = 46;
  assert.deepEqual(sampleHeadPeelStrip(front + 5, front, slope, radius), { q: front + 5, yOffset: 0 });
  assert.deepEqual(sampleHeadPeelStrip(front, front, slope, radius), { q: front, yOffset: 0 });
  const near = sampleHeadPeelStrip(front - 0.1, front, slope, radius);
  assert.ok(near.yOffset >= 0 && near.yOffset < 0.001);
  const curled = sampleHeadPeelStrip(front - 160, front, slope, radius);
  assert.ok(curled.q > front && curled.yOffset > 0);

  const attached = sampleHeadPeelPose(0.8, 1000, 1000);
  const lifting = sampleHeadPeelPose(0.9, 1000, 1000);
  const off = sampleHeadPeelPose(1, 1000, 1000);
  assert.equal(attached.shiftX, 0);
  assert.equal(Math.abs(attached.shiftY), 0);
  assert.ok(lifting.shiftX > 0 && lifting.shiftY < 0 && lifting.opacity === 1);
  assert.ok(off.shiftX > lifting.shiftX && off.shiftY < lifting.shiftY);
  assert.equal(off.opacity, 0);
});

test("head tear edge keeps the U while adding deterministic coarse paper variation", () => {
  const positions = [0.15, 0.3, 0.5, 0.7, 0.85];
  const samples = positions.map((x) => sampleHeadTearEdge(x, 1400, 1300, 1));
  const repeat = positions.map((x) => sampleHeadTearEdge(x, 1400, 1300, 1));

  assert.deepEqual(samples, repeat);
  assert.ok(Math.max(...samples) - Math.min(...samples) > 0.02);
  assert.ok(samples.some((value, index) => Math.abs(value - sampleHeadTearContour(positions[index])) > 0.002));
  for (const x of [0.1, 0.12, 0.88, 0.9]) {
    assert.equal(sampleHeadTearEdge(x, 1400, 1300, 1), sampleHeadTearContour(x), "outer joins are smooth while the center retains paper detail");
  }
});
