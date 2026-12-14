import assert from "node:assert/strict";
import test from "node:test";
import { shouldUseReducedMotion } from "./reduced-motion.ts";

test("system preference and motion=reduce URL override select static motion", () => {
  assert.equal(shouldUseReducedMotion(true, ""), true);
  assert.equal(shouldUseReducedMotion(false, "?motion=reduce"), true);
  assert.equal(shouldUseReducedMotion(false, "?section=media&motion=reduce"), true);
  assert.equal(shouldUseReducedMotion(false, "?motion=full"), false);
  assert.equal(shouldUseReducedMotion(false, "?section=media"), false);
});
