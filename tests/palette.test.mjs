import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { DARK, LIGHT, paint, pinLight, schemeStyle } from "../src/components/sea/palette.ts";

const css = readFileSync(new URL("../src/styles/variables.css", import.meta.url), "utf8");
const [light, dark] = css.split("@media screen and (prefers-color-scheme: dark)");
const value = (block, name) => block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();

// the scenes inline these values (as var() fallbacks, and in standalone SVGs), so the stylesheet mustn't drift from them
for (const name of Object.keys(LIGHT)) {
  test(`--${name} matches the palette in both schemes`, () => {
    assert.equal(value(light, name), LIGHT[name], "light");
    assert.equal(value(dark, name), DARK[name], "dark");
  });
}

test("standalone SVGs carry both schemes", () => {
  const style = schemeStyle();
  assert.match(style, /^<style>:root\{.*\}@media \(prefers-color-scheme:dark\)\{:root\{.*\}\}<\/style>$/);
  assert.ok(style.includes(`--paper:${LIGHT.paper}`) && style.includes(`--paper:${DARK.paper}`));
});

test("pinLight leaves plain light colours for renderers without CSS", () => {
  const svg = `<svg>${schemeStyle()}<g stroke="${paint("scene-ink")}" fill="${paint("paper")}"/></svg>`;
  assert.equal(pinLight(svg), `<svg><g stroke="${LIGHT["scene-ink"]}" fill="${LIGHT.paper}"/></svg>`);
});
