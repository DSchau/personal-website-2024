import assert from "node:assert/strict";
import test from "node:test";

import { escapeHtml, renderContactEmail } from "../src/lib/contact-email-template.ts";

const base = {
  name: "Alex Example",
  email: "alex@example.com",
  message: "Hi!\n\nLine one\nLine two",
  receivedAt: new Date("2026-12-05T22:11:00-08:00"),
  country: "US",
};

test("the sender's name, address and message can't inject HTML", () => {
  const { html } = renderContactEmail({
    ...base,
    name: `<img src=x onerror=alert(1)>`,
    email: `a"b@example.com`,
    message: `<script>alert(1)</script> <a href="https://spam.example">win</a>`,
  });
  assert.doesNotMatch(html, /<script>|<img src=x|<a href="https:\/\/spam/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.equal(escapeHtml(`<&>"'`), "&lt;&amp;&gt;&quot;&#39;");
});

test("blank lines become paragraphs and line breaks are kept", () => {
  const { html } = renderContactEmail(base);
  assert.match(html, /<p[^>]*>Hi!<\/p><p[^>]*>Line one<br>Line two<\/p>/);
});

test("the subject stays on one line however the name is written", () => {
  const { subject } = renderContactEmail({ ...base, name: "  Alex\r\nBcc: victim@example.com  " });
  assert.equal(subject, "Hello from website | Alex Bcc: victim@example.com");
  assert.doesNotMatch(subject, /[\r\n]/);
});

test("the footer shows when it arrived and the sender's country by name", () => {
  const { html, text } = renderContactEmail(base);
  assert.match(html, /Received Dec 5, 2026, 10:11\sPM PST<br>Country: United States/);
  assert.match(text, /Received Dec 5, 2026, 10:11\sPM PST\nCountry: United States$/);
});

test("unknown or missing countries are left out", () => {
  for (const country of ["XX", null, undefined, "not-a-code"]) {
    const { html } = renderContactEmail({ ...base, country });
    assert.doesNotMatch(html, /Country:/, String(country));
  }
  assert.match(renderContactEmail({ ...base, country: "T1" }).html, /Country: Tor/);
});

test("the reply button writes back to the sender", () => {
  const { html } = renderContactEmail(base);
  assert.match(html, /href="mailto:alex@example\.com\?subject=Re%3A%20Hello%20from%20dustinschau\.com"/);
  assert.match(html, />Reply to Alex<\/a>/);
});

test("the plain-text part has the sender and the message as written", () => {
  const { text } = renderContactEmail(base);
  assert.ok(text.startsWith("Alex Example <alex@example.com>\n\nHi!\n\nLine one\nLine two\n"));
});
