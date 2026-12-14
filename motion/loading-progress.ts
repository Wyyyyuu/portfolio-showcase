export const LOADER_SHOW_GRACE_MS = 120;

/** Keep 100 reserved for the moment every required resource and the scene renderer have settled. */
export function sampleLoadingPercent(completed: number, total: number, terminal = false): number {
  if (terminal) return 100;
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(99, Math.max(0, Math.floor((Math.max(0, completed) / total) * 99)));
}

export function shouldShowLoader(resourcesPending: boolean, elapsedMs: number): boolean {
  return resourcesPending && Number.isFinite(elapsedMs) && elapsedMs >= LOADER_SHOW_GRACE_MS;
}

export function mayStartIntro(resourcesReady: boolean, elapsedMs: number): boolean {
  return resourcesReady && Number.isFinite(elapsedMs) && elapsedMs >= 0;
}
