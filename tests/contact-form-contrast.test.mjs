import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// the contact form's fields must read clearly in both schemes (#101)
const css = readFileSync(new URL("../src/styles/variables.css", import.meta.url), "utf8");
const form = readFileSync(new URL("../src/components/contact-form/contact-form.module.css", import.meta.url), "utf8");
const [light, dark] = css.split("@media screen and (prefers-color-scheme: dark)");

const value = (block, name) => block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
// follow var(--x) through the block, falling back to the light defaults
const resolve = (block, name) => {
  const raw = value(block, name) ?? value(light, name);
  const ref = raw?.match(/^var\(--([\w-]+)\)$/);
  return ref ? resolve(block, ref[1]) : raw;
};

const luminance = (hex) => {
  const digits = hex.length === 4 ? hex.slice(1).replace(/./g, "$&$&") : hex.slice(1);
  const [r, g, b] = digits.match(/../g).map((c) => {
    const v = parseInt(c, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [scheme, block] of [["light", light], ["dark", dark]]) {
  const fill = resolve(block, "input-bg");
  const check = (fg, min) => {
    const ratio = contrast(resolve(block, fg), fill);
    assert.ok(ratio >= min, `--${fg} on --input-bg is ${ratio.toFixed(2)}:1, want ${min}:1`);
  };
  test(`${scheme}: field text and placeholder meet WCAG AA`, () => {
    check("text-color", 4.5);
    check("input-placeholder-color", 4.5);
  });
}

test("dark: field border is lighter than its fill and stands out from both fill and page", () => {
  const fill = resolve(dark, "input-bg");
  const border = resolve(dark, "input-border-color");
  assert.ok(luminance(border) > luminance(fill), "border darker than fill");
  assert.ok(contrast(border, fill) >= 3, "border vs fill");
  assert.ok(contrast(border, resolve(dark, "bg-color")) >= 3, "border vs page");
});

test("light: fields keep the page background and border", () => {
  assert.equal(value(light, "input-bg"), "var(--bg-color)");
  assert.equal(value(light, "input-border-color"), "var(--border-color)");
});

test("contact form styles its fields with the input variables", () => {
  const rule = (selector) => form.replace(/\/\*[\s\S]*?\*\//g, "").match(new RegExp(`(?:^|\\})\\s*${selector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  const fields = rule("input, textarea");
  assert.match(fields, /background-color:\s*var\(--input-bg\)/);
  assert.match(fields, /border:[^;]*var\(--input-border-color\)/);
  assert.match(rule("input::placeholder, textarea::placeholder"), /(?:^|[;{\s])color:\s*var\(--input-placeholder-color\)/);
});
