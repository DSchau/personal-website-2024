-- One row per blog post, keyed by the post's entry id (the URL slug).
-- Cumulative impression count only: no per-day history, no visitor data.
CREATE TABLE IF NOT EXISTS views (
  slug TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0)
);
