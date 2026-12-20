// Pure helpers for the /api/views counter. The count itself lives in D1
// (one row per slug, see migrations/0001_views.sql); nothing here touches
// the network or any visitor-identifying data.

// Slugs are collection entry ids: directory/file names or a `slug:` value.
// Keep the check tight so a POST can't write arbitrary keys into the table.
export const isValidSlug = (slug: unknown): slug is string =>
  typeof slug === "string" &&
  slug.length > 0 &&
  slug.length <= 200 &&
  /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(slug);

// Automated traffic shouldn't inflate a counter that's displayed on the
// page. This is a best-effort user-agent check, not a bot-detection system:
// Plausible (already loaded site-wide) remains the analytics source of truth.
const BOT_UA = /bot|crawler|spider|slurp|facebookexternalhit|bingpreview|duckduckgo|headless|curl|wget|python-requests|axios|go-http|okhttp|lighthouse|pagespeed|google page speed|bingbot|yandex|baiduspider/i;

export const isBotUserAgent = (userAgent: string | null | undefined): boolean =>
  !userAgent || BOT_UA.test(userAgent);

export const formatViews = (count: number): string =>
  `${count.toLocaleString("en-US")} ${count === 1 ? "view" : "views"}`;
