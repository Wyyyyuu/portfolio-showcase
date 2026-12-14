import type { ShowEvent } from "../content/events.ts";

export type EventFilters = {
  country: string;
  city: string;
  type: string;
  query: string;
};

export type EventFacet = "country" | "city" | "type";

const normalized = (value: string) => value.trim().toLocaleLowerCase();

export function filterEvents(
  events: readonly ShowEvent[],
  filters: EventFilters,
): ShowEvent[] {
  const query = normalized(filters.query);

  return events.filter((event) => {
    if (filters.country && event.country !== filters.country) return false;
    if (filters.city && event.city !== filters.city) return false;
    if (filters.type && event.type !== filters.type) return false;
    if (!query) return true;

    const searchable = [event.venue, event.city, event.region ?? "", event.country]
      .map(normalized)
      .join(" ");
    return searchable.includes(query);
  });
}

/** Each facet is derived from the current results while ignoring its own value. */
export function getEventFacetOptions(
  events: readonly ShowEvent[],
  filters: EventFilters,
): Record<EventFacet, string[]> {
  const unique = (facet: EventFacet) => {
    const facetResults = filterEvents(events, { ...filters, [facet]: "" });
    return [...new Set(facetResults.map((event) => event[facet]))].sort((a, b) =>
      a.localeCompare(b, "zh-CN"),
    );
  };

  return {
    country: unique("country"),
    city: unique("city"),
    type: unique("type"),
  };
}

export const emptyEventFilters: EventFilters = {
  country: "",
  city: "",
  type: "",
  query: "",
};

export const EVENT_PAGE_SIZE = 12;
