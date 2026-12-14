import type { Point } from "./gaze.ts";

export const GAZE_IDLE_DELAY_MS = 800;

export interface GazeActivity {
  pointer: Point | null;
  expiresAt: number;
}

export const EMPTY_GAZE_ACTIVITY: GazeActivity = { pointer: null, expiresAt: 0 };

export function recordGazeMovement(activity: GazeActivity, point: Point, now: number): GazeActivity {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(now)) return activity;
  if (activity.pointer?.x === point.x && activity.pointer.y === point.y) return activity;
  return { pointer: point, expiresAt: now + GAZE_IDLE_DELAY_MS };
}

export function activeGazePointer(activity: GazeActivity, now: number): Point | null {
  return activity.pointer && Number.isFinite(now) && now < activity.expiresAt ? activity.pointer : null;
}

export function clearGazeActivity(): GazeActivity {
  return EMPTY_GAZE_ACTIVITY;
}
