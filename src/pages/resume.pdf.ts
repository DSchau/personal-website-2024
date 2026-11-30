import type { APIRoute } from 'astro'

import work from '@/assets/work.yaml'
import contact from '@/assets/contact.yaml'
import meta from '@/assets/meta.yaml'
import profile from '@/assets/profile.yaml'
import serifFont from '@/assets/fonts/GeistSerif-Regular.ttf'
import { renderResume, type ResumeContact, type ResumeRole } from '@/lib/resume-pdf'

// Built from the same data as /work, so it's baked with each deploy
export const prerender = true

const SHOWN = ['email', 'linkedin', 'github']

// The PDF is shared beyond the site, so always point at production (not localhost in dev)
const SITE = new URL('https://dustinschau.com')

export const GET: APIRoute = async () => {
	const links = (contact as { href: string; label: string }[])
		.filter((link) => SHOWN.includes(link.label))
		.map(({ href, label }) => ({
			href,
			icon: label as ResumeContact['icon'],
			// the icon names the network, so social links only need the handle
			label: label === 'email' ? href.replace(/^mailto:/, '') : href.replace(/\/$/, '').split('/').at(-1)!,
		}))
	const host = SITE.host
	links.splice(1, 0, { href: SITE.origin, label: host, icon: 'website' })

	const updated = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

	const { bytes } = await renderResume({
		name: meta.title,
		headline: profile.headline,
		location: profile.location,
		summary: profile.summary,
		contacts: links,
		roles: work as ResumeRole[],
		// arrayBufferPlugin (astro.config.mjs) loads fonts as ArrayBuffers; Astro types them as URLs
		serifFont: serifFont as unknown as ArrayBuffer,
		footer: `${host}/work · Updated ${updated}`,
	})

	return new Response(new Uint8Array(bytes), {
		headers: {
			'Content-Type': 'application/pdf',
			'Content-Disposition': 'inline; filename="dustin-schau-resume.pdf"',
		},
	})
}
