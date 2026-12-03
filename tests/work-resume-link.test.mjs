import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

// checks the production build in dist/ (run `pnpm run build` first)
const page = path.join(import.meta.dirname, "..", "dist/client/work/index.html");
const skip = existsSync(page) ? false : "run pnpm run build first";

test("/work opens the résumé PDF in a new tab instead of downloading it", { skip }, () => {
  const links = readFileSync(page, "utf8").match(/<a\s[^>]*href="\/resume\.pdf"[^>]*>/g) ?? [];
  assert.ok(links.length > 0, "no link to /resume.pdf");
  for (const link of links) {
    assert.doesNotMatch(link, /\sdownload(\s|=|>)/, link);
    assert.match(link, /\starget="_blank"/, link);
    assert.match(link, /\srel="[^"]*\bnoopener\b[^"]*"/, link);
  }
});
