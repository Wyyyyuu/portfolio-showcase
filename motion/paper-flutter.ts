export interface PaperFlutterState {
  displacementPx: number;
  velocityPxPerSecond: number;
  timeMs: number;
}

export interface PaperFlutterSample {
  state: PaperFlutterState;
  offsetPx: number;
  active: boolean;
}

export interface PaperIdleFlutterSample {
  offsetPx: number;
  active: boolean;
}

const FLUTTER_FREQUENCY_HZ = 6.2;
const FLUTTER_DAMPING_RATIO = 0.19;
const MIN_ACTIVE_ENERGY_PX = 0.02;
const MAX_SCROLL_VELOCITY_PX_PER_SECOND = 1600;
const MIN_SCROLL_INTERVAL_MS = 16;
const MAX_SCROLL_INTERVAL_MS = 80;

/** A deterministic low-amplitude flutter while a visible loose paper curl remains open. */
export function samplePaperIdleFlutter(
  timeMs: number,
  maxAmplitudePx: number,
  enabled: boolean,
): PaperIdleFlutterSample {
  const amplitude = Math.max(0, finiteOrZero(maxAmplitudePx));
  if (!enabled || amplitude === 0 || !Number.isFinite(timeMs)) {
    return { offsetPx: 0, active: false };
  }

  const time = timeMs / 1000;
  const wave =
    0.5 * Math.sin(2 * Math.PI * 1.17 * time + 0.37) +
    0.31 * Math.sin(2 * Math.PI * 1.93 * time + 1.83) +
    0.19 * Math.sin(2 * Math.PI * 2.71 * time + 2.61);
  const peak = 0.5 + 0.31 + 0.19;
  return { offsetPx: clamp((wave / peak) * amplitude, -amplitude, amplitude), active: true };
}

export function createPaperFlutterState(timeMs = 0): PaperFlutterState {
  return { displacementPx: 0, velocityPxPerSecond: 0, timeMs: finiteOrZero(timeMs) };
}

export function estimatePaperScrollVelocity(
  previousScrollY: number,
  currentScrollY: number,
  elapsedMs: number,
): number {
  if (
    !Number.isFinite(previousScrollY) ||
    !Number.isFinite(currentScrollY) ||
    !Number.isFinite(elapsedMs) ||
    elapsedMs <= 0
  ) {
    return 0;
  }

  const sampleWindowMs = clamp(elapsedMs, MIN_SCROLL_INTERVAL_MS, MAX_SCROLL_INTERVAL_MS);
  return ((currentScrollY - previousScrollY) / sampleWindowMs) * 1000;
}

/** Advance one bounded, underdamped paper spring to a monotonic clock time. */
export function advancePaperFlutter(
  state: PaperFlutterState,
  timeMs: number,
  maxAmplitudePx: number,
): PaperFlutterSample {
  const now = Number.isFinite(timeMs) ? Math.max(state.timeMs, timeMs) : state.timeMs;
  const maxAmplitude = Math.max(0, finiteOrZero(maxAmplitudePx));
  if (maxAmplitude === 0 || !Number.isFinite(state.displacementPx) || !Number.isFinite(state.velocityPxPerSecond)) {
    return { state: createPaperFlutterState(now), offsetPx: 0, active: false };
  }

  const elapsedSeconds = (now - state.timeMs) / 1000;
  if (elapsedSeconds >= 1.6) {
    return { state: createPaperFlutterState(now), offsetPx: 0, active: false };
  }

  const angularFrequency = FLUTTER_FREQUENCY_HZ * Math.PI * 2;
  const decayRate = FLUTTER_DAMPING_RATIO * angularFrequency;
  const dampedFrequency = angularFrequency * Math.sqrt(1 - FLUTTER_DAMPING_RATIO ** 2);
  const envelope = Math.exp(-decayRate * elapsedSeconds);
  const cosine = Math.cos(dampedFrequency * elapsedSeconds);
  const sine = Math.sin(dampedFrequency * elapsedSeconds);
  const sineCoefficient =
    (state.velocityPxPerSecond + decayRate * state.displacementPx) / dampedFrequency;
  const wave = state.displacementPx * cosine + sineCoefficient * sine;
  let displacementPx = envelope * wave;
  let velocityPxPerSecond = envelope * (
    -decayRate * wave -
    state.displacementPx * dampedFrequency * sine +
    sineCoefficient * dampedFrequency * cosine
  );

  ({ displacementPx, velocityPxPerSecond } = limitFlutterEnergy(
    displacementPx,
    velocityPxPerSecond,
    maxAmplitude,
    angularFrequency,
  ));

  const energy = flutterEnergy(displacementPx, velocityPxPerSecond, angularFrequency);
  if (energy < MIN_ACTIVE_ENERGY_PX) {
    return { state: createPaperFlutterState(now), offsetPx: 0, active: false };
  }

  return {
    state: { displacementPx, velocityPxPerSecond, timeMs: now },
    offsetPx: clamp(displacementPx, -maxAmplitude, maxAmplitude),
    active: true,
  };
}

/** Add scroll energy while preserving the spring's phase and bounded amplitude. */
export function drivePaperFlutter(
  state: PaperFlutterState,
  scrollVelocityPxPerSecond: number,
  timeMs: number,
  maxAmplitudePx: number,
): PaperFlutterSample {
  const advanced = advancePaperFlutter(state, timeMs, maxAmplitudePx);
  const velocity = finiteOrZero(scrollVelocityPxPerSecond);
  const maxAmplitude = Math.max(0, finiteOrZero(maxAmplitudePx));
  const targetEnergy = maxAmplitude * clamp(
    Math.abs(velocity) / MAX_SCROLL_VELOCITY_PX_PER_SECOND,
    0,
    1,
  );
  if (targetEnergy <= 0 || maxAmplitude === 0) return advanced;

  const angularFrequency = FLUTTER_FREQUENCY_HZ * Math.PI * 2;
  const currentEnergy = flutterEnergy(
    advanced.state.displacementPx,
    advanced.state.velocityPxPerSecond,
    angularFrequency,
  );
  if (targetEnergy <= currentEnergy) return advanced;

  let displacementPx = advanced.state.displacementPx;
  let springVelocity = advanced.state.velocityPxPerSecond;
  if (currentEnergy < 0.001) {
    displacementPx = 0;
    springVelocity = Math.sign(velocity) * targetEnergy * angularFrequency;
  } else {
    const scale = targetEnergy / currentEnergy;
    displacementPx *= scale;
    springVelocity *= scale;
  }

  ({ displacementPx, velocityPxPerSecond: springVelocity } = limitFlutterEnergy(
    displacementPx,
    springVelocity,
    maxAmplitude,
    angularFrequency,
  ));

  return {
    state: {
      displacementPx,
      velocityPxPerSecond: springVelocity,
      timeMs: advanced.state.timeMs,
    },
    offsetPx: clamp(displacementPx, -maxAmplitude, maxAmplitude),
    active: true,
  };
}

function limitFlutterEnergy(
  displacementPx: number,
  velocityPxPerSecond: number,
  maxAmplitudePx: number,
  angularFrequency: number,
): Pick<PaperFlutterState, "displacementPx" | "velocityPxPerSecond"> {
  const energy = flutterEnergy(displacementPx, velocityPxPerSecond, angularFrequency);
  if (energy <= maxAmplitudePx || energy === 0) return { displacementPx, velocityPxPerSecond };
  const scale = maxAmplitudePx / energy;
  return {
    displacementPx: displacementPx * scale,
    velocityPxPerSecond: velocityPxPerSecond * scale,
  };
}

function flutterEnergy(displacementPx: number, velocityPxPerSecond: number, angularFrequency: number): number {
  return Math.hypot(displacementPx, velocityPxPerSecond / angularFrequency);
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
