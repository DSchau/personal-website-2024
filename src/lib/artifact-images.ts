import sharp from 'sharp'

// Build-time thumbnails for the artifact cards on /work: each linked page's
// og:image, fetched once per build and baked into /og/artifacts/<slug>.webp,
// so the site never hotlinks (or depends on) someone else's server.

export const THUMB_WIDTH = 480
export const THUMB_HEIGHT = 252 // the 1.91:1 og:image shape

const TIMEOUT_MS = 10_000
const cache = new Map<string, Promise<Uint8Array<ArrayBuffer> | null>>()

export function artifactSlug(href: string): string {
	const { host, pathname, search } = new URL(href)
	return `${host}${pathname}${search}`
		.toLowerCase()
		.replace(/^www\./, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
}

function ogImageUrl(html: string, base: string): string | null {
	for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
		if (!/(?:property|name)=["'](?:og:image|og:image:url|twitter:image)["']/i.test(tag)) continue
		const content = tag.match(/content=["']([^"']+)["']/i)?.[1]
		if (content) return new URL(content.replaceAll('&amp;', '&'), base).href
	}
	return null
}

async function fetchThumbnail(href: string, attempt = 1): Promise<Uint8Array<ArrayBuffer> | null> {
	try {
		const page = await fetch(href, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'user-agent': 'Mozilla/5.0 (compatible; dustinschau.com)' } })
		const src = page.ok ? ogImageUrl(await page.text(), page.url) : null
		if (!src) return null
		const image = await fetch(src, { signal: AbortSignal.timeout(TIMEOUT_MS) })
		if (!image.ok) return null
		const webp = await sharp(Buffer.from(await image.arrayBuffer()))
			.resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: 'cover', position: 'centre' })
			.webp({ quality: 78 })
			.toBuffer()
		return new Uint8Array(webp)
	} catch (error) {
		if (attempt < 3) return fetchThumbnail(href, attempt + 1)
		console.warn(`[artifacts] no og:image for ${href}: ${error}`)
		return null
	}
}

export function artifactThumbnail(href: string): Promise<Uint8Array<ArrayBuffer> | null> {
	let pending = cache.get(href)
	if (!pending) cache.set(href, (pending = fetchThumbnail(href)))
	return pending
}
