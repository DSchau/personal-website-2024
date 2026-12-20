import assert from "node:assert/strict";
import test from "node:test";

import { formatViews, isBotUserAgent, isValidSlug } from "../src/lib/views.ts";

test("real post slugs validate", () => {
  for (const slug of ["hello-world", "2017-07-13-hello-world", "on-excellence", "readme", "a.b_c-d"]) {
    assert.equal(isValidSlug(slug), true, slug);
  }
});

test("missing, empty and injection-shaped slugs are rejected", () => {
  for (const slug of ["", " leading-space", "../etc/passwd", "a/b", "a?x=1", "a;DROP TABLE views", "x".repeat(201), 42, null, undefined]) {
    assert.equal(isValidSlug(slug), false, String(slug));
  }
});

test("common bots, crawlers and headless agents are filtered", () => {
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "HeadlessChrome/120.0",
    "curl/8.4.0",
    "Mozilla/5.0 (compatible; bingbot/2.0)",
    null,
    undefined,
    "",
  ]) {
    assert.equal(isBotUserAgent(ua), true, String(ua));
  }
});

test("ordinary browsers are not filtered", () => {
  assert.equal(isBotUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"), false);
  assert.equal(isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"), false);
});

test("counts are formatted with thousands separators and singular/plural", () => {
  assert.equal(formatViews(0), "0 views");
  assert.equal(formatViews(1), "1 view");
  assert.equal(formatViews(12), "12 views");
  assert.equal(formatViews(12345), "12,345 views");
});
