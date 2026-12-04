import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { groupReadsByYear } from "../src/lib/reads-by-year.ts";

const library = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "..", "src/data/books.json"), "utf8")
);

test("each year totals its books' pages, newest year first", () => {
  const groups = groupReadsByYear([
    { dateRead: "2025-03-01", pageCount: 300 },
    { dateRead: "2024-12-31", pageCount: 120 },
    { dateRead: "2025-11-20", pageCount: 0 },
    { dateRead: "2025-01-02", pageCount: 250 },
    { dateRead: "not a date", pageCount: 999 },
  ]);
  assert.deepEqual(
    groups.map(({ year, books, pages }) => ({ year, books: books.length, pages })),
    [
      { year: 2025, books: 3, pages: 550 },
      { year: 2024, books: 1, pages: 120 },
    ]
  );
});

test("yearly page totals add up to every dated read's pages", () => {
  const dated = library.filter((book) => book.shelves.includes("read") && book.dateRead);
  const groups = groupReadsByYear(dated);
  const total = dated.reduce((sum, book) => sum + book.pageCount, 0);
  assert.equal(groups.reduce((sum, group) => sum + group.pages, 0), total);
});

// checks the production build in dist/ (run `pnpm run build` first)
const page = path.join(import.meta.dirname, "..", "dist/client/books/index.html");
const skip = existsSync(page) ? false : "run pnpm run build first";

test("/books shows each year's page count", { skip }, () => {
  const html = readFileSync(page, "utf8");
  const dated = library.filter((book) => book.shelves.includes("read") && book.dateRead);
  for (const { year, pages } of groupReadsByYear(dated)) {
    if (pages === 0) continue;
    const heading = html.match(new RegExp(`<h4[^>]*id="year-${year}"[^>]*>[\\s\\S]*?</h4>`))?.[0];
    assert.ok(heading, `no heading for ${year}`);
    assert.match(heading, new RegExp(`${pages.toLocaleString("en-US")}\\s*pages`), `${year} heading`);
  }
});
