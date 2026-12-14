import type { UrlObject } from "url";

export type NavigationHref = string | UrlObject;

function sourceRequestsReducedMotion(search: string): boolean {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
    .get("motion") === "reduce";
}

function queryIncludesMotion(query: string): boolean {
  return new URLSearchParams(query.startsWith("?") ? query.slice(1) : query).has("motion");
}

function appendMotionQuery(query: string): string {
  const prefix = query.startsWith("?") ? "?" : "";
  const body = prefix ? query.slice(1) : query;
  return `${prefix}${body}${body ? "&" : ""}motion=reduce`;
}

function preserveOnStringHref(href: string): string {
  if (!href || href.startsWith("#") || href.startsWith("//") || /^[a-z][a-z\d+.-]*:/i.test(href)) {
    return href;
  }

  const hashIndex = href.indexOf("#");
  const beforeHash = hashIndex < 0 ? href : href.slice(0, hashIndex);
  const hash = hashIndex < 0 ? "" : href.slice(hashIndex);
  const queryIndex = beforeHash.indexOf("?");
  const path = queryIndex < 0 ? beforeHash : beforeHash.slice(0, queryIndex);
  const query = queryIndex < 0 ? "" : beforeHash.slice(queryIndex + 1);
  if (queryIncludesMotion(query)) return href;

  return `${path}?${query}${query ? "&" : ""}motion=reduce${hash}`;
}

function isExternalUrlObject(href: UrlObject): boolean {
  return Boolean(
    href.protocol || href.host || href.hostname || href.slashes ||
    href.pathname?.startsWith("//") ||
    (href.pathname && /^[a-z][a-z\d+.-]*:/i.test(href.pathname)),
  );
}

function preserveOnUrlObject(href: UrlObject): UrlObject {
  if (isExternalUrlObject(href)) return href;

  if (href.search) {
    if (queryIncludesMotion(href.search)) return href;
    return { ...href, search: appendMotionQuery(href.search) };
  }

  if (typeof href.query === "string") {
    if (queryIncludesMotion(href.query)) return href;
    return { ...href, query: appendMotionQuery(href.query) };
  }

  if (href.query && typeof href.query === "object") {
    if (href.query.motion !== undefined) return href;
    return { ...href, query: { ...href.query, motion: "reduce" } };
  }

  if (!href.pathname) return href;
  return { ...href, query: { motion: "reduce" } };
}

/** Preserve an explicit motion override without forwarding unrelated source query parameters. */
export function inheritReducedMotionHref<T extends NavigationHref>(href: T, currentSearch: string): T {
  if (!sourceRequestsReducedMotion(currentSearch)) return href;
  const nextHref = typeof href === "string" ? preserveOnStringHref(href) : preserveOnUrlObject(href);
  return nextHref as T;
}
