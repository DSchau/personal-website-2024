// Cloudflare Turnstile guards the contact form: the browser gets a token from
// the widget and the server checks it with siteverify before sending mail.
// https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

export const TURNSTILE_SITE_KEY = "0x4AAAAAAGiWtkAhMoXbwseC";
// Cloudflare's test keys: the widget always passes and the secret accepts
// only its dummy tokens. Used in `astro dev`, where the real key won't load.
export const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";
export const TURNSTILE_TEST_SECRET = "1x0000000000000000000000000000000AA";

// Turnstile adds a hidden input with this name to the form it renders in.
export const TURNSTILE_FIELD = "cf-turnstile-response";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5000;

export type TurnstileResult = { ok: true } | { ok: false; status: 400 | 502; error: string };

interface VerifyOptions {
  token: string | null | undefined;
  secret: string | undefined;
  remoteip?: string | null;
  fetchImpl?: typeof fetch;
}

export async function verifyTurnstile({
  token,
  secret,
  remoteip,
  fetchImpl = fetch,
}: VerifyOptions): Promise<TurnstileResult> {
  if (!token) {
    return { ok: false, status: 400, error: "Please complete the verification" };
  }
  if (!secret) {
    console.error("TURNSTILE_SECRET_KEY is not set");
    return { ok: false, status: 502, error: "Unable to verify the form right now" };
  }

  const body = new URLSearchParams({ secret, response: token });
  if (remoteip) body.set("remoteip", remoteip);

  let outcome: { success?: boolean; "error-codes"?: string[] };
  try {
    const response = await fetchImpl(SITEVERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`siteverify returned ${response.status}`);
    outcome = await response.json();
  } catch (error) {
    console.error("Turnstile siteverify failed:", error);
    return { ok: false, status: 502, error: "Unable to verify the form right now" };
  }

  if (outcome.success === true) {
    return { ok: true };
  }

  const codes = outcome["error-codes"] ?? [];
  if (codes.includes("internal-error")) {
    return { ok: false, status: 502, error: "Unable to verify the form right now" };
  }
  // invalid, expired or already-used tokens: almost always a bot, otherwise
  // the visitor can retry once the widget refreshes
  console.warn("Turnstile rejected a contact form submission:", codes.join(", ") || "no error code");
  return { ok: false, status: 400, error: "Verification failed, please try again" };
}
