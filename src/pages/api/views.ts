import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

import { formatViews, isBotUserAgent, isValidSlug } from "../../lib/views";

export const prerender = false;

// Per-post impression counter, backed by the VIEWS_DB D1 binding
// (wrangler.jsonc). Blog posts are prerendered, so the count can't be baked
// into the HTML: the post page POSTs here once on load and renders the
// returned count, and GET returns the current count without incrementing.
//
// Counts impressions, not unique visitors, and stores nothing about the
// visitor: no IP, no user agent, no referrer. Plausible still handles
// analytics; this only powers the number shown under each post.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const unavailable = () =>
  json({ error: "View counter is not configured." }, 503);

const readCount = async (slug: string): Promise<number> => {
  const row = await env.VIEWS_DB!
    .prepare("SELECT count FROM views WHERE slug = ?")
    .bind(slug)
    .first<{ count: number }>();
  return row?.count ?? 0;
};

const getSlug = async (request: Request, url: URL): Promise<string | null> => {
  const fromQuery = url.searchParams.get("slug");
  if (fromQuery !== null) return isValidSlug(fromQuery) ? fromQuery : null;
  if (request.method !== "POST") return null;
  try {
    const body: unknown = await request.json();
    const slug = (body as { slug?: unknown } | null)?.slug;
    return isValidSlug(slug) ? slug : null;
  } catch {
    return null;
  }
};

export const GET: APIRoute = async ({ request, url }) => {
  const slug = await getSlug(request, url);
  if (!slug) return json({ error: "A valid `slug` query parameter is required." }, 400);
  if (!env.VIEWS_DB) return unavailable();

  const count = await readCount(slug);
  return json({ slug, count, formatted: formatViews(count) });
};

export const POST: APIRoute = async ({ request, url }) => {
  const slug = await getSlug(request, url);
  if (!slug) return json({ error: "A valid `slug` is required." }, 400);
  if (!env.VIEWS_DB) return unavailable();

  if (isBotUserAgent(request.headers.get("user-agent"))) {
    // Don't count it, but don't leak that either: report the current count.
    const count = await readCount(slug);
    return json({ slug, count, formatted: formatViews(count) });
  }

  // Atomic upsert: a separate read-then-write would race concurrent loads.
  await env.VIEWS_DB
    .prepare(
      "INSERT INTO views (slug, count) VALUES (?, 1) " +
        "ON CONFLICT(slug) DO UPDATE SET count = count + 1",
    )
    .bind(slug)
    .run();
  const count = await readCount(slug);
  return json({ slug, count, formatted: formatViews(count) });
};
