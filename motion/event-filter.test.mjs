import test from "node:test";
import assert from "node:assert/strict";
import { EVENT_PAGE_SIZE, filterEvents, getEventFacetOptions } from "./event-filter.ts";

const fixtures = [
  { id: "a", date: "2026-05-01", venue: "Paper Hall", city: "Shanghai", country: "China", type: "Live" },
  { id: "b", date: "2026-06-01", venue: "Blue Room", city: "Beijing", country: "China", type: "Talk" },
  { id: "c", date: "2026-07-01", venue: "North Stage", city: "Osaka", country: "Japan", type: "Live" },
];

test("event search covers venue, city, and country without changing filters", () => {
  assert.deepEqual(filterEvents(fixtures, { country: "", city: "", type: "", query: "paper" }).map((event) => event.id), ["a"]);
  assert.deepEqual(filterEvents(fixtures, { country: "", city: "", type: "", query: "japan" }).map((event) => event.id), ["c"]);
});

test("facets respond to the other active filters and omit the selected facet", () => {
  const options = getEventFacetOptions(fixtures, { country: "China", city: "", type: "Live", query: "" });
  assert.deepEqual(options.country, ["China", "Japan"]);
  assert.deepEqual(options.city, ["Shanghai"]);
  assert.deepEqual(options.type, ["Live", "Talk"]);
});

test("empty data yields no invented facet values and the first page is twelve items", () => {
  assert.deepEqual(filterEvents([], { country: "", city: "", type: "", query: "" }), []);
  assert.deepEqual(getEventFacetOptions([], { country: "", city: "", type: "", query: "" }), {
    country: [], city: [], type: [],
  });
  assert.equal(EVENT_PAGE_SIZE, 12);
});
