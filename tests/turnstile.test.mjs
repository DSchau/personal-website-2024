import assert from "node:assert/strict";
import test from "node:test";

import { verifyTurnstile } from "../src/lib/turnstile.ts";

function fakeFetch(respond) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), body: new URLSearchParams(init.body) });
    return respond();
  };
  return { fetchImpl, calls };
}

const quiet = (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "warn", () => {});
};

test("a passing token is accepted and sent with the secret and visitor IP", async () => {
  const { fetchImpl, calls } = fakeFetch(() => Response.json({ success: true }));

  const result = await verifyTurnstile({ token: "tok", secret: "shh", remoteip: "203.0.113.7", fetchImpl });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /challenges\.cloudflare\.com\/turnstile\/v0\/siteverify$/);
  assert.equal(calls[0].body.get("secret"), "shh");
  assert.equal(calls[0].body.get("response"), "tok");
  assert.equal(calls[0].body.get("remoteip"), "203.0.113.7");
});

test("a submission without a token is rejected without calling Cloudflare", async () => {
  const { fetchImpl, calls } = fakeFetch(() => Response.json({ success: true }));

  for (const token of ["", null, undefined]) {
    const result = await verifyTurnstile({ token, secret: "shh", fetchImpl });
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
  }
  assert.equal(calls.length, 0);
});

test("a missing secret fails closed", async (t) => {
  quiet(t);
  const { fetchImpl, calls } = fakeFetch(() => Response.json({ success: true }));

  const result = await verifyTurnstile({ token: "tok", secret: undefined, fetchImpl });

  assert.equal(result.ok, false);
  assert.equal(result.status, 502);
  assert.equal(calls.length, 0);
});

test("invalid, expired or reused tokens are rejected as bad requests", async (t) => {
  quiet(t);
  for (const codes of [["invalid-input-response"], ["timeout-or-duplicate"], []]) {
    const { fetchImpl } = fakeFetch(() => Response.json({ success: false, "error-codes": codes }));
    const result = await verifyTurnstile({ token: "tok", secret: "shh", fetchImpl });
    assert.equal(result.ok, false);
    assert.equal(result.status, 400, codes.join());
  }
});

test("Cloudflare being unavailable is a 502, not the visitor's fault", async (t) => {
  quiet(t);
  const responses = [
    () => Response.json({ success: false, "error-codes": ["internal-error"] }),
    () => new Response("oops", { status: 500 }),
    () => {
      throw new Error("network down");
    },
  ];
  for (const respond of responses) {
    const { fetchImpl } = fakeFetch(respond);
    const result = await verifyTurnstile({ token: "tok", secret: "shh", fetchImpl });
    assert.equal(result.ok, false);
    assert.equal(result.status, 502);
  }
});
