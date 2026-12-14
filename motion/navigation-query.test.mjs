import assert from "node:assert/strict";
import test from "node:test";
import { inheritReducedMotionHref } from "./navigation-query.ts";

test("adds only an explicit reduced-motion override to internal links", () => {
  assert.equal(inheritReducedMotionHref("/projects/field-notes", "?motion=reduce&campaign=summer"), "/projects/field-notes?motion=reduce");
  assert.equal(inheritReducedMotionHref("/watch-listen?source=home#listen", "motion=reduce"), "/watch-listen?source=home&motion=reduce#listen");
  assert.equal(inheritReducedMotionHref("?tab=recent#top", "?motion=reduce"), "?tab=recent&motion=reduce#top");
  assert.equal(inheritReducedMotionHref("#shows-list", "?motion=reduce"), "#shows-list");
  assert.equal(inheritReducedMotionHref("/about", "?motion=full&campaign=summer"), "/about");
  assert.equal(inheritReducedMotionHref("/about", "?campaign=summer"), "/about");
});

test("does not replace a target motion setting and preserves its encoded query and hash", () => {
  assert.equal(inheritReducedMotionHref("/watch-listen?source=a%20b&motion=full#listen", "?motion=reduce"), "/watch-listen?source=a%20b&motion=full#listen");
  assert.equal(inheritReducedMotionHref("/watch-listen?motion=&source=a%20b#listen", "?motion=reduce"), "/watch-listen?motion=&source=a%20b#listen");
});

test("leaves external destinations unchanged", () => {
  assert.equal(inheritReducedMotionHref("https://example.com/shop?item=1", "?motion=reduce"), "https://example.com/shop?item=1");
  assert.equal(inheritReducedMotionHref("mailto:hello@example.com", "?motion=reduce"), "mailto:hello@example.com");
  assert.equal(inheritReducedMotionHref("//example.com/path", "?motion=reduce"), "//example.com/path");
});

test("preserves UrlObject fields while adding the explicit override", () => {
  const href = { pathname: "/projects/field-notes", query: { source: "home", tag: ["a", "b"] }, hash: "details" };
  assert.deepEqual(inheritReducedMotionHref(href, "?motion=reduce"), {
    pathname: "/projects/field-notes",
    query: { source: "home", tag: ["a", "b"], motion: "reduce" },
    hash: "details",
  });
  assert.deepEqual(inheritReducedMotionHref({ pathname: "/about", search: "?from=menu", hash: "bio" }, "?motion=reduce"), {
    pathname: "/about",
    search: "?from=menu&motion=reduce",
    hash: "bio",
  });
  assert.deepEqual(inheritReducedMotionHref({ pathname: "/shows", query: "from=home%20menu" }, "?motion=reduce"), {
    pathname: "/shows",
    query: "from=home%20menu&motion=reduce",
  });
  assert.deepEqual(inheritReducedMotionHref({ pathname: "/about", query: { motion: "full" } }, "?motion=reduce"), {
    pathname: "/about",
    query: { motion: "full" },
  });
  assert.deepEqual(inheritReducedMotionHref({ protocol: "https:", host: "example.com", pathname: "/" }, "?motion=reduce"), {
    protocol: "https:",
    host: "example.com",
    pathname: "/",
  });
});
