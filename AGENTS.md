# AGENTS.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development
Use **pnpm** only (`pnpm install`, `pnpm run …`); the version is pinned in `package.json`'s `packageManager`. Don't use npm or yarn: a second lockfile drifts from `pnpm-lock.yaml`. Install-script and peer-range settings live in `pnpm-workspace.yaml`.

- `pnpm run dev` - Start local dev server at `localhost:4321`
- `pnpm run build` - Fetch full git history if the clone is shallow, type check with `astro check`, then build production site to `./dist/`
- `pnpm test` - Node's test runner over `tests/*.test.mjs`
- `pnpm run test:layout` - Playwright layout checks in `tests/layout/` against `dist/client` (run `pnpm run build` first; `pnpm exec playwright install chromium` once). They check element bounds at the phone widths, not just page `scrollWidth`. Screenshot baselines are Linux-only, so other platforms skip them; refresh with `--update-snapshots`, which needs Linux.
- `pnpm run preview` - Preview the production build locally in Cloudflare's `workerd` runtime (run `pnpm run build` first)

Both `astro dev` and `astro preview` run on-demand routes in `workerd` (via the Cloudflare Vite plugin), not Node. Local state lives in `.wrangler/` and preview secrets are copied from `.env` into `dist/server/.dev.vars` (both git-ignored).

### Performance gate
`.github/workflows/lighthouse.yml` runs Lighthouse CI (mobile, 3 runs, median) on every PR to `main` against the prerendered pages in `dist/client/`, then posts a summary comment (edited in place on each push). Runs on `main` save `lighthouse-summary.json` as the `lighthouse-baseline` artifact, and PRs compare against the newest one. Pages and budgets live in `lighthouserc.cjs`: byte budgets, CLS, accessibility and best practices fail the check, and the noisier performance score and TBT only warn. To run it locally after `pnpm run build`: `pnpm dlx @lhci/cli@0.15.1 autorun` (needs Chrome; set `CHROME_PATH` if it isn't found).

### Deployment
This site is deployed to **Cloudflare Workers** (static assets + a Worker) using the `@astrojs/cloudflare` adapter in SSR mode (`output: 'server'`). The build writes static files to `dist/client/` and the Worker to `dist/server/`, along with a generated `dist/server/wrangler.json` (derived from the root `wrangler.jsonc`). Adapter v13+ no longer targets Cloudflare Pages.

Books come from Goodreads, which hides shelf pages from signed-out visitors and no longer has public shelf RSS feeds. Read history and the favorites shelf live in `src/data/books.json`. It was seeded from a library export (`pnpm run import-books path/to/goodreads_library_export.csv`, which overwrites the file) and is kept current by `pnpm run sync-books`, which `.github/workflows/sync-books.yml` runs daily and commits. The sync reads the public Year in Books page for the current year (and last year in January): a book there that isn't in `books.json` is added, dated the day it was first seen, with its cover from that page and its page count from Open Library (Goodreads' book pages answer scripts with a bot challenge, HTTP 202). Ratings come from the public shelf widget (`/review/custom_widget/<id>`, the 100 most recent read and currently-reading books; it ignores its `shelf` parameter). Favorites aren't public anywhere, so the `favorites` shelf is edited by hand in `books.json`. Currently reading is scraped from the public profile page when the prerendered homepage builds, so it only refreshes on deploy; if the scrape fails the section is hidden.

## Environment Variables

Required environment variables (see `.env.sample`):
- `RESEND_API_KEY` - Used for contact form email functionality via Resend
- `TURNSTILE_SECRET_KEY` (optional) - Cloudflare Turnstile secret for the contact form. Set as a Worker secret only (`wrangler secret put`), not a build variable; without it `/api/email` rejects every message, except in `astro dev`, which falls back to Turnstile's test secret

These are configured in `astro.config.mjs` under `env.schema` using Astro's typed environment system (`astro:env/server` and `astro:env/client`).

## Architecture

### Framework & Rendering
- **Astro 7** with SSR mode (`output: 'server'`) deployed to Cloudflare Workers
- Mix of **prerendered static pages** (blog posts) and **server-rendered pages** (OG images, contact form API)
- Prerendering runs in Node (`prerenderEnvironment: 'node'`) so build-time env vars are visible and the prerendered header/footer can read git history
- **React components** via `@astrojs/react` for interactive UI (navigation, forms, etc.)
- Path aliases configured with `@/*` pointing to `./src/*`

### Content Management
Uses **Astro Content Collections** with the Content Layer API (defined in `src/content.config.ts`, using `glob()` loaders and `z` from `astro/zod`):

1. **posts** collection
   - Blog posts stored in `src/content/posts/` as Markdown files
   - The entry `id` is the URL slug: the directory/file name, or the `slug:` frontmatter field when set (several older posts use it). Render with `render(entry)` from `astro:content`
   - Schema includes: title, date, tags, excerpt, featured status, featuredImage, canonicalLink
   - `draft: true` posts are only built in dev; production builds give them no page, so they're also absent from the sitemap, RSS and listings
   - `unlisted: true` posts are published at their URL (and in the sitemap) but left out of `/posts`, the homepage and RSS
   - Visibility rules live in `src/lib/post-visibility.ts` (`isRoutable`, `isListed`)
   - `lastModified` field is automatically added by the `remarkModifiedTime` plugin (uses git log)
   - Accessed via `getCollection('posts')`

2. **favorites** collection (YAML data)
   - Data files in `src/content/favorites/`
   - Schema for categorized favorites: books, films, series, albums, songs, games
   - Each category contains items with: key, title, subtitle, hyperlink, image

### Dynamic Routes & APIs

**API Routes** (`src/pages/api/`):
- `/api/og.png.ts` - Dynamic OG image generation using `@cloudflare/pages-plugin-vercel-og`
  - Accepts `title`, `tags`, and `excerpt` query parameters (`type=books` redirects to the prerendered `/og/books.png`)
  - Uses custom fonts loaded as ArrayBuffers (Geist Serif TTF, SFPro) via custom Vite plugin (Satori can't read woff2)
  - Set to `prerender: false` for runtime generation
  - `Layout.astro` emits og:image/twitter:image for every page via its `image` prop, defaulting to an `/api/og.png` card from the page title and description (`src/lib/og-image.ts` builds the URL); posts pass tags and excerpt, `/books` passes the prerendered `/og/books.png`

- `/api/email.ts` - Contact form submission endpoint using Resend
  - Requires a Cloudflare Turnstile token (`src/lib/turnstile.ts`), checked with siteverify before anything else. The form loads the widget on first focus (so it costs the homepage nothing until used) with `appearance: 'interaction-only'`, so it's invisible unless Cloudflare wants a click. The widget is "dustinschau.com contact form" (managed mode, allowed on dustinschau.com and the workers.dev URL); `astro dev` uses Cloudflare's always-pass test keys, and `astro preview` on localhost can't get a real token
  - Email validation with normalization, MX record checks, and disposable email detection (`src/lib/contact-email.ts`); invalid input returns 400, an upstream DNS/Resend failure returns 502
  - Uses Cloudflare DNS API for MX lookups
  - Sends me an HTML email (plus a plain-text part) built by `src/lib/contact-email-template.ts`: table layout with inline styles, dark mode for clients that support it, everything the sender typed HTML-escaped and never linkified, and the sender's country from Cloudflare's `CF-IPCountry` header

**Résumé PDF** (`/resume.pdf`, linked from `/work`):
- Prerendered by `src/pages/resume.pdf.ts` from the data behind `/work`: `work.yaml`, `contact.yaml`, `meta.yaml`, and `profile.yaml` (headline, location, and the summary that's also the `/work` intro)
- Laid out by hand with `pdf-lib` in `src/lib/resume-pdf.ts`: Geist Serif for the name and employers, Helvetica for body text. Always exactly one US Letter page: type scales down to `MIN_SCALE`, and if it still overflows, content is dropped (oldest highlights first, then descriptions, then roles). `tests/resume-pdf.test.mjs` checks this

**Dynamic Pages**:
- `/posts/[...slug].astro` - Individual blog post pages
  - Uses `getStaticPaths()` with `getCollection('posts')` for prerendering
  - Wrapped in `BlogPost.astro` layout

### Custom Plugins & Integrations

**Vite Plugins** (in `astro.config.mjs`):
- `arrayBufferPlugin()` - Custom plugin to load font files (`.ttf`, `.otf`, `.woff`, `.woff2`) and `.bin` files as `Uint8Array` buffers for Cloudflare compatibility. Uses the `load` hook because Vite 8's bundler reads modules as UTF-8 before transforms run
- `bundleVercelOgPlugin()` - Makes `@cloudflare/pages-plugin-vercel-og` (`.bin` font + `.wasm` imports) work in the Node prerender environment (for `/og/books.png`), and excludes it from dev dependency pre-bundling
- `clientNoProcessShimPlugin()` - Keeps the adapter's `globalThis.process` banner out of browser bundles
- `@rollup/plugin-yaml` - Import YAML files (e.g., `assets/meta.yaml` for site metadata)

**Integrations**:
- `pagesTrailingSlashRedirects()` - Emits `_redirects` rules so `/page` and `/page/index.html` 308 to `/page/`, matching the old Pages behaviour (Workers static assets would otherwise use a temporary 307)

**Markdown**: rendered with the `unified()` processor from `@astrojs/markdown-remark` (Astro 7's default, Sätteri, doesn't run remark/rehype plugins).

**Remark Plugin**:
- `remarkModifiedTime()` - Adds `lastModified` frontmatter field using `git log` for each post

**Rehype Configuration**:
- `rehype-pretty-code` with Dracula theme for syntax highlighting
- Custom visitors for empty lines and highlighted lines
- `rehypeHeadingAnchors()` wraps each h2–h6 in a link to its own id (GitHub-style slugs from `rehypeHeadingIds`, e.g. `/posts/readme/#misc-metadata`), with a hover `#` styled in `typography.css`

### GitHub Integration
No GitHub token or API client:
- `getGitStats()` (`src/lib/git-history.ts`) reads commits this year, lifetime commits and the last commit date from the local clone, once per build. `Layout.astro` passes them to the header and footer. CI clones are shallow (Cloudflare Workers Builds included), so `pnpm run build` first runs `scripts/ensure-full-history.mjs` (`git fetch --unshallow`; the repo is public); if history is still shallow, the stats are left out rather than wrong
- `getRepositories()` (`src/lib/get-repositories.ts`) reads the pinned repos from the public `github.com/dschau` profile page (GraphQL `pinnedItems` needs auth), then each repo's details from the unauthenticated REST API (60 requests/hour per IP; this makes 6, once per build). On failure the homepage hides the section

### Seasonal layers
- On holidays the homepage sea, the footer and the /favorites night get a seasonal layer (snow and a sleigh, fireworks, a jack-o'-lantern sun, N7 Day's mass relay, …), each with a small easter egg
- Windows live in `src/components/seasons/calendar.ts` and are checked against the **visitor's** local date, so they don't depend on when the site was last deployed. `seasons-client.ts` (in `Layout.astro`'s script) is the only code on every page; on the day it fetches the prerendered `/seasons/<id>-<scene>.svg` (drawings in `decor.ts`, self-contained CSS from `season.css`, built by `fragments.ts`) and inserts it into the scene's `[data-season-scene]` root
- Things the footer family wear follow them as they walk: `family-walk.ts` sets `--hx`/`--hy` on each figure
- Preview with `?season=<id>` on any page; `/variations2` (unlisted, noindex) shows them all

### Styling
- Typeface: **Geist Serif** (vercel.com/font, OFL) for all headings/serif text, `system-ui` for body. It's self-hosted via Astro's Fonts API (`fonts` in `astro.config.mjs`, `<Font>` in `Layout.astro`) as `--font-geist-serif`, aliased to `--header-font`. It has a single weight (400): never bold it. Its `ELSH` axis swaps dot shapes (0 circle, 25 square, 50 triangle, 75 heart), used for the section-title hover. OG images use `src/assets/fonts/GeistSerif-Regular.ttf`; SVG diagrams shown as `<img>` embed a glyph subset (`@font-face` data URI)
- Responsive targets include iPhone Duo's Safari viewports: 382, 385 (split view), 594, 669 and 951px wide, with heights down to ~368px
- Global CSS in `src/styles/` directory (globals.css, typography.css, variables.css, code.css)
- CSS Modules for component-specific styles (e.g., `work.module.css`)
- No CSS framework; custom CSS throughout

### Icons
- Every icon comes from the **Central Icon System** in Figma ([central-icon-system-v1.35](https://www.figma.com/design/ZLZdIuD9mXZkMwG4GIeqsM/central-icon-system-v1.35)), exported at the `filled=off, stroke=2, radius=2, join=round` variant (brand marks only come filled). Don't add an icon library.
- The Figma MCP server is configured in `.mcp.json` (Claude Code) and `.pi/mcp.json` (pi); sign in once (`pi mcp login figma`). With it, `use_figma` can call `exportAsync({ format: 'SVG_STRING' })` on a variant node from the file's Icons page.
- Drawings live in `src/components/icon/icons.ts`, split into named parts; render with `<Icon name="…" />` from `icon.tsx`. Everything is monochrome `currentColor` (outlines, or fills for brand marks). Keep Central's geometry as exported; the only marks of our own are the home's chimney and `extra` parts that show mid-gesture (smoke, sparks, signal rings, the books' turning page).
- Each nav/footer/external-link icon has a hover gesture in `icon-gestures.ts` (pure functions of time, played by `icon-motion.ts`). Leaving the link eases the icon back to rest within ~120ms. `pnpm test` checks every gesture starts and ends on the resting drawing and only moves parts its icon has.

### Image Handling
- Images in content (e.g. post images) are optimized to webp at build time via the adapter's `imageService: 'compile'`; there's no runtime image transformation
- `image.layout: 'constrained'` gives markdown images and `<Image>` a responsive `srcset`. The `rehypeMarkdownImageSizes()` plugin sets a tight `sizes` (`min(100vw, 50vh × aspect, width)`) to match the 50vh cap in `blog-post.module.css`, and opts SVGs out with `layout: 'none'`
- Keep source images ≤ 2560px on the long edge (the largest srcset breakpoint for the compile service)
- The content layer caches rendered markdown: after changing markdown plugins, delete `node_modules/.astro/data-store.json` (or `.astro/`) before rebuilding
- Uses `@unpic/astro` for responsive imgix images (its `astro` peer range is stale, so `pnpm-workspace.yaml` allows Astro 7 for it under `peerDependencyRules`)
- Home page preconnects to `dschau-website.imgix.net` for performance

### Redirects
Configured in `astro.config.mjs`:
- `/uses` → `/posts/uses`
- `/blog` → `/posts`
- `/readme` → `/posts/readme`
- `/posts/2026-10-03-new-beginnings` → `/posts/2026-10-03-the-sameness-of-ai/`

The adapter writes both trailing-slash variants of each source path to `_redirects`.

## Important Notes

- The site uses a custom font loading strategy via the `arrayBufferPlugin()` to ensure fonts work in Cloudflare's runtime
- `compressHTML: true` keeps Astro's HTML-aware whitespace handling (Astro 7 defaults to JSX-style stripping, which removes spaces between inline elements)
- Endpoints with a file extension (e.g. `/api/og.png`) can't be requested with a trailing slash since Astro 6
- OG images are generated at runtime with custom fonts, not prerendered
- Contact form spam protection: Cloudflare Turnstile, then email validation (normalization, MX records, disposable email detection)
- Blog posts support both `date` and `lastModified` (from git) frontmatter fields
