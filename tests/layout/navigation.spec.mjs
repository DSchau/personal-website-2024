// The sticky nav has room above and below its links, keeps them optically
// centred, and stays out of the way of jump targets and scrolling (#108).
import { test, expect } from '@playwright/test'
import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const ORIGIN = 'http://site.test'
const DIST = new URL('../../dist/client/', import.meta.url).pathname
const WIDTHS = [320, 390, 594, 951]

const TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.xml': 'application/xml',
}

const exists = (path) => stat(path).then((s) => s.isFile(), () => false)

// serve dist/client straight from disk; block every other origin
async function open(page, pathname, width) {
  await page.setViewportSize({ width, height: 800 })
  await page.unroute('**/*')
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== ORIGIN) return route.abort()
    let path = join(DIST, normalize(decodeURIComponent(url.pathname)))
    if (url.pathname.endsWith('/')) path = join(path, 'index.html')
    else if (!(await exists(path)) && (await exists(join(path, 'index.html')))) path = join(path, 'index.html')
    if (!path.startsWith(DIST) || !(await exists(path))) return route.fulfill({ status: 404, body: '' })
    return route.fulfill({
      body: await readFile(path),
      contentType: TYPES[extname(path)] ?? 'application/octet-stream',
    })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${ORIGIN}${pathname}`, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
}

// a long built post with a heading anchor that sits well down the page
async function findPostWithHeading() {
  const dir = join(DIST, 'posts')
  for (const slug of (await readdir(dir)).sort()) {
    const file = join(dir, slug, 'index.html')
    if (!(await exists(file))) continue
    const html = await readFile(file, 'utf8')
    const ids = [...html.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1])
    if (ids.length >= 2 && html.length > 40_000) return { path: `/posts/${slug}/`, id: ids[ids.length - 1] }
  }
  throw new Error('no built post with h2 anchors')
}

test('the nav has room above and below its links, which stay centred on one row', async ({ page }) => {
  for (const width of WIDTHS) {
    await open(page, '/', width)
    const m = await page.evaluate(() => {
      const nav = document.querySelector('nav[data-headroom]')
      const css = getComputedStyle(nav)
      const box = nav.getBoundingClientRect()
      const items = [...nav.querySelectorAll('li')].map((li) => li.getBoundingClientRect())
      return {
        paddingTop: parseFloat(css.paddingTop),
        paddingBottom: parseFloat(css.paddingBottom),
        items: items.map((l) => ({ top: l.top, topGap: l.top - box.top, bottomGap: box.bottom - l.bottom })),
      }
    })
    expect(m.paddingTop, `padding-top at ${width}px`).toBeGreaterThanOrEqual(8)
    expect(m.paddingBottom, `padding-bottom at ${width}px`).toBeGreaterThanOrEqual(12)
    expect(m.items.length).toBeGreaterThanOrEqual(5)
    for (const item of m.items) {
      expect(Math.abs(item.top - m.items[0].top), `one row at ${width}px`).toBeLessThanOrEqual(1)
      expect(item.topGap, `inside the bar at ${width}px`).toBeGreaterThanOrEqual(0)
      // bottom is intentionally ~4px deeper than the top so labels read centred
      const offset = item.bottomGap - item.topGap
      expect(offset, `centred at ${width}px`).toBeGreaterThanOrEqual(0)
      expect(offset, `centred at ${width}px`).toBeLessThanOrEqual(5)
    }
  }
})

test('jumping to a heading lands it below the sticky nav', async ({ page }) => {
  const post = await findPostWithHeading()
  for (const width of WIDTHS) {
    await open(page, post.path, width)
    const { top, navHeight } = await page.evaluate((id) => {
      const heading = document.getElementById(id)
      heading.scrollIntoView()
      return {
        top: heading.getBoundingClientRect().top,
        navHeight: document.querySelector('nav[data-headroom]').offsetHeight,
      }
    }, post.id)
    expect(top, `#${post.id} at ${width}px`).toBeGreaterThanOrEqual(navHeight)
  }
})

test('the nav still hides on scroll down and returns on scroll up', async ({ page }) => {
  const post = await findPostWithHeading()
  await open(page, post.path, 951)
  const nav = page.locator('nav[data-headroom]')
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 150)
    await page.waitForTimeout(50)
  }
  await expect(nav).toHaveAttribute('data-hidden', '')
  for (let i = 0; i < 2; i++) {
    await page.mouse.wheel(0, -150)
    await page.waitForTimeout(50)
  }
  await expect(nav).not.toHaveAttribute('data-hidden')
})
