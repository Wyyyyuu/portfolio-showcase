export type PaperSwing = { angle: number; velocity: number; target: number };

export const PAPER_SWING_LIMIT = 3.2;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** A damped pendulum in degrees. Small substeps keep fast input and slow frames bounded. */
export function stepPaperSwing(state: PaperSwing, elapsed: number): PaperSwing {
  let angle = state.angle, velocity = state.velocity;
  const target = clamp(state.target, -1.8, 1.8);
  const duration = clamp(Number.isFinite(elapsed) ? elapsed : 0, 0, .05);
  const count = Math.max(1, Math.ceil(duration / (1 / 120)));
  const dt = duration / count;
  for (let i = 0; i < count; i++) {
    velocity += ((target - angle) * 78 - velocity * 7.8) * dt;
    angle += velocity * dt;
    if (Math.abs(angle) > PAPER_SWING_LIMIT) {
      angle = clamp(angle, -PAPER_SWING_LIMIT, PAPER_SWING_LIMIT);
      if (velocity * angle > 0) velocity *= -.15;
    }
  }
  if (Math.abs(angle - target) < .002 && Math.abs(velocity) < .015) return { angle: target, velocity: 0, target };
  return { angle, velocity, target };
}

/** Mouse travel deposits a local gust; moving over the blank board affects nearby paper too. */
export function paperGust(travel: number, speed: number, distance: number, radius: number) {
  const reach = Math.exp(-((Math.max(0, distance) / Math.max(1, radius)) ** 2));
  return Math.min(Math.max(0, travel) / 70, .55) * (.35 + Math.min(Math.max(0, speed) / 1000, 1.8)) * reach;
}

/** The free edge bends independently from the pin's lateral pendulum. */
export function stepPaperBend(state: PaperSwing, elapsed: number, stiffness = 32): PaperSwing {
  let angle = state.angle, velocity = state.velocity;
  const target = clamp(state.target, 0, 7);
  const duration = clamp(Number.isFinite(elapsed) ? elapsed : 0, 0, .05);
  const count = Math.max(1, Math.ceil(duration / (1 / 120))), dt = duration / count;
  for (let i = 0; i < count; i++) {
    velocity += ((target - angle) * stiffness - velocity * 4.8) * dt;
    angle += velocity * dt;
    if (angle > 9) { angle = 9; if (velocity > 0) velocity *= -.15; }
    if (angle < 0) { angle = 0; if (velocity < 0) velocity *= -.2; }
  }
  if (Math.abs(angle - target) < .003 && Math.abs(velocity) < .02) return { angle: target, velocity: 0, target };
  return { angle, velocity, target };
}
