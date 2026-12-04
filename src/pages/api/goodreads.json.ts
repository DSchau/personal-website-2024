import { type APIRoute } from "astro";

import {
  getCurrentlyReading,
  getFavoriteBooks,
  getReadBooks,
  groupReadsByYear,
  isCompletedRead,
  type GoodreadsBook,
} from "../../lib/goodreads";

export const prerender = false;

// Browsers revalidate hourly; the Cloudflare edge holds the response for a
// day. Only currently-reading reaches Goodreads; the other shelves are
// served from src/data/books.json.
const CACHE_CONTROL = "public, max-age=3600, s-maxage=86400";

const SHELVES: Record<string, () => GoodreadsBook[] | Promise<GoodreadsBook[]>> = {
  read: getReadBooks,
  "currently-reading": getCurrentlyReading,
  favorites: getFavoriteBooks,
};

export const GET: APIRoute = async function GET({ url }) {
  const shelf = url.searchParams.get("shelf") ?? "read";
  const loadShelf = SHELVES[shelf];

  if (!loadShelf) {
    return new Response(
      JSON.stringify({
        error: `Unknown shelf "${shelf}". Valid shelves: ${Object.keys(SHELVES).join(", ")}.`,
      }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  let books: GoodreadsBook[];
  try {
    books = await loadShelf();
  } catch (error) {
    console.error(`Goodreads shelf "${shelf}" failed:`, error);
    books = [];
  }

  // Per-year totals for the read history, newest year first. Books without
  // a finish date aren't counted.
  const years =
    shelf === "read"
      ? groupReadsByYear(books.filter(isCompletedRead)).map(({ year, books: yearBooks, pages }) => ({
          year,
          books: yearBooks.length,
          pages,
        }))
      : undefined;

  return new Response(JSON.stringify({ shelf, count: books.length, years, books }), {
    status: books.length > 0 ? 200 : 503,
    headers: {
      "Content-Type": "application/json",
      // Don't cache a failed currently-reading scrape for a day.
      "Cache-Control": books.length > 0 ? CACHE_CONTROL : "no-store",
    },
  });
};
