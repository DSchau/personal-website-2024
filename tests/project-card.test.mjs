// The project card's created date must stay legible on the card header in dark mode (#102).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const DARK_QUERY = "@media screen and (prefers-color-scheme: dark)";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const [moduleLight, moduleDark] = read("../src/components/project/project.module.css").split(DARK_QUERY);
const [, variablesDark] = read("../src/styles/variables.css").split(DARK_QUERY);

const find = (block, selector, property) => {
  const body = block.match(new RegExp(`(?:^|[\\s}])\\${selector}\\s*\\{([^}]*)\\}`))?.[1];
  return body?.match(new RegExp(`(?:^|[\\s;])${property}:\\s*([^;]+);`))?.[1].trim();
};

const rule = (block, selector, property) => {
  const value = find(block, selector, property);
  assert.ok(value, `no ${property} in ${selector}`);
  return value;
};

// a dark override wins; without one the base rule applies
const darkRule = (selector, property) =>
  find(moduleDark, selector, property) ?? rule(moduleLight, selector, property);

const resolve = (value, variables) => {
  const name = value.match(/^var\(--([\w-]+)\)$/)?.[1];
  if (!name) return value;
  const resolved = variables.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
  assert.ok(resolved, `--${name} not defined`);
  return resolved;
};

const luminance = (hex) => {
  const [r, g, b] = hex.slice(1).match(/../g).map((c) => {
    const s = parseInt(c, 16) / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("dark-mode date meets WCAG AA contrast on the card header", () => {
  const date = resolve(darkRule(".date", "color"), variablesDark);
  const header = resolve(darkRule(".header", "background-color"), variablesDark);
  const ratio = contrast(date, header);
  assert.ok(ratio >= 4.5, `${date} on ${header} is ${ratio.toFixed(2)}:1`);
});

test("light-mode date and header are unchanged", () => {
  assert.equal(rule(moduleLight, ".date", "color"), "var(--border-color)");
  assert.equal(rule(moduleLight, ".header", "background-color"), "#333");
});
