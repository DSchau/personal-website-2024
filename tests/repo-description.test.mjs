import assert from "node:assert/strict";
import test from "node:test";

import { renderRepoDescription } from "../src/lib/repo-description.ts";

test("GitHub emoji shortcodes become emoji", () => {
  assert.equal(
    renderRepoDescription(":wrench: .files, including ~/.macos — sensible defaults"),
    "🔧 .files, including ~/.macos — sensible defaults"
  );
  assert.equal(renderRepoDescription(":tada::+1:"), "🎉👍");
});

test("unknown shortcodes and times are left alone", () => {
  assert.equal(renderRepoDescription("meet at 10:30:00 :not-an-emoji:"), "meet at 10:30:00 :not-an-emoji:");
});

test("inline markdown is rendered", () => {
  assert.equal(renderRepoDescription("A Gatsby email *application*"), "A Gatsby email <em>application</em>");
  assert.equal(renderRepoDescription("uses `marked`"), "uses <code>marked</code>");
});

test("raw HTML is escaped, not passed through", () => {
  const html = renderRepoDescription('<img src=x onerror="alert(1)"> & more');
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
  assert.match(html, /&amp; more/);
});

test("a missing description renders nothing", () => {
  assert.equal(renderRepoDescription(null), "");
  assert.equal(renderRepoDescription(""), "");
});
