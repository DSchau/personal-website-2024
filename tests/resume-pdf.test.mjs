import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { PDFDocument } from "pdf-lib";

import { renderResume, MIN_SCALE } from "../src/lib/resume-pdf.ts";

const serifFont = await readFile(new URL("../src/assets/fonts/GeistSerif-Regular.ttf", import.meta.url));

const base = {
  name: "Dustin Schau",
  headline: "Product & Engineering leader",
  location: "San Francisco, CA",
  summary: "**I like building things.** And [solving problems](https://example.com).",
  contacts: [{ label: "me@example.com", href: "mailto:me@example.com", icon: "email" }],
  serifFont,
};

const role = (i, highlights) => ({
  title: `Title ${i}`,
  employer: `Employer ${i}`,
  location: "San Francisco, CA",
  date: "2020-2023",
  description: "A description with a [link](https://example.com) — and an em dash. ".repeat(3),
  highlights: Array.from({ length: highlights }, () => "**Bold lead.** A highlight that goes on for a while to wrap onto multiple lines. ".repeat(2)),
});

async function pages(bytes) {
  return (await PDFDocument.load(bytes)).getPageCount();
}

test("a short résumé renders on one page at full size", async () => {
  const result = await renderResume({ ...base, roles: [role(1, 2)] });
  assert.equal(await pages(result.bytes), 1);
  assert.equal(result.scale, 1);
  assert.equal(result.trimmed, 0);
});

test("an overlong résumé still renders on exactly one page", async () => {
  for (const [roles, highlights] of [[8, 5], [25, 10], [100, 0]]) {
    const result = await renderResume({
      ...base,
      roles: Array.from({ length: roles }, (_, i) => role(i, highlights)),
    });
    assert.equal(await pages(result.bytes), 1);
    assert.ok(result.scale >= MIN_SCALE, `scale ${result.scale} stays legible`);
    assert.ok(result.trimmed > 0);
  }
});

test("the real résumé fits on one page", async () => {
  // js-yaml is what @rollup/plugin-yaml parses work.yaml with
  const { load } = await import("js-yaml");
  const work = load(await readFile(new URL("../src/assets/work.yaml", import.meta.url), "utf8"));
  const result = await renderResume({ ...base, roles: work });
  assert.equal(await pages(result.bytes), 1);
});
