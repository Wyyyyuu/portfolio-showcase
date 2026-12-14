export function shouldUseReducedMotion(systemPreference: boolean, search: string): boolean {
  if (systemPreference) return true;
  const query = search.startsWith("?") ? search.slice(1) : search;
  return new URLSearchParams(query).get("motion") === "reduce";
}
