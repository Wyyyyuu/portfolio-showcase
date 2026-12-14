export const GAZE_DIRECTIONS = [
  "right",
  "down-right",
  "down",
  "down-left",
  "left",
  "up-left",
  "up",
  "up-right",
] as const;

export type GazeDirection = (typeof GAZE_DIRECTIONS)[number];
export type GazeState = "neutral" | "cross" | GazeDirection;

export interface Point {
  x: number;
  y: number;
}

export interface FaceRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface GazeCalibration {
  gazeOrigin: Point;
  noseCenter: Point;
  noseRadius: Point;
  neutralRadius: number;
  directionHysteresisDegrees: number;
  noseExitScale: number;
  /** Extra cross-eyed target centered between the inner eye corners. */
  bridgeRadius?: Point;
  /** Independent lower-row thresholds, normalized to the portrait dimensions. */
  lowerDirectionZone?: Point;
}

const TAU = Math.PI * 2;

function isFinitePoint(point: Point): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y);
}

export function selectGaze(
  pointer: Point,
  rect: FaceRect,
  calibration: GazeCalibration,
  previous: GazeState,
  enabled: boolean,
  pointerMoved = true,
): GazeState {
  if (
    !enabled ||
    !isFinitePoint(pointer) ||
    !Number.isFinite(rect.left) ||
    !Number.isFinite(rect.top) ||
    !Number.isFinite(rect.width) ||
    !Number.isFinite(rect.height) ||
    rect.width <= 0 ||
    rect.height <= 0 ||
    !isFinitePoint(calibration.gazeOrigin) ||
    !isFinitePoint(calibration.noseCenter) ||
    !isFinitePoint(calibration.noseRadius) ||
    calibration.noseRadius.x <= 0 ||
    calibration.noseRadius.y <= 0 ||
    !Number.isFinite(calibration.neutralRadius) ||
    calibration.neutralRadius < 0
  ) {
    return "neutral";
  }

  // A layout change under a stationary pointer is not a second gaze input.
  if (!pointerMoved) return previous;

  const u = (pointer.x - rect.left) / rect.width;
  const v = (pointer.y - rect.top) / rect.height;
  const exitScale = previous === "cross" ? Math.max(1, calibration.noseExitScale) : 1;
  const noseX = (u - calibration.noseCenter.x) / (calibration.noseRadius.x * exitScale);
  const noseY = (v - calibration.noseCenter.y) / (calibration.noseRadius.y * exitScale);
  if (noseX * noseX + noseY * noseY <= 1) return "cross";

  const bridge = calibration.bridgeRadius;
  if (bridge && isFinitePoint(bridge) && bridge.x > 0 && bridge.y > 0) {
    const bridgeX = (u - calibration.gazeOrigin.x) / (bridge.x * exitScale);
    const bridgeY = (v - calibration.gazeOrigin.y) / (bridge.y * exitScale);
    if (bridgeX * bridgeX + bridgeY * bridgeY <= 1) return "cross";
  }

  const dx = (u - calibration.gazeOrigin.x) * rect.width;
  const dy = (v - calibration.gazeOrigin.y) * rect.height;
  const deadZone = calibration.neutralRadius * Math.min(rect.width, rect.height);
  if (Math.hypot(dx, dy) <= deadZone) return "neutral";

  const lowerZone = calibration.lowerDirectionZone;
  if (lowerZone && isFinitePoint(lowerZone) && lowerZone.x > 0 && lowerZone.y > 0) {
    const wasLower = previous === "down" || previous === "down-left" || previous === "down-right";
    const lowerThreshold = lowerZone.y * (wasLower ? 0.8 : 1);
    if (v - calibration.gazeOrigin.y >= lowerThreshold) {
      // Sideways distance must not make an already-lower pointer look horizontal.
      const horizontal = u - calibration.gazeOrigin.x;
      const sideThreshold = lowerZone.x;
      if (horizontal < -sideThreshold * (previous === "down-left" ? 0.85 : 1)) return "down-left";
      if (horizontal > sideThreshold * (previous === "down-right" ? 0.85 : 1)) return "down-right";
      return "down";
    }
  }

  const angle = (Math.atan2(dy, dx) + TAU) % TAU;
  const previousIndex = GAZE_DIRECTIONS.indexOf(previous as GazeDirection);
  if (previousIndex >= 0) {
    const oldCenter = (previousIndex * Math.PI) / 4;
    const difference = Math.abs(Math.atan2(Math.sin(angle - oldCenter), Math.cos(angle - oldCenter)));
    const hysteresis = Math.max(0, calibration.directionHysteresisDegrees) * (Math.PI / 180);
    if (difference <= Math.PI / 8 + hysteresis) return previous;
  }

  return GAZE_DIRECTIONS[Math.round(angle / (Math.PI / 4)) % GAZE_DIRECTIONS.length];
}
