import type { APIRoute, GetStaticPaths } from 'astro'

import work from '@/assets/work.yaml'
import { artifactSlug, artifactThumbnail } from '@/lib/artifact-images'

export const prerender = true

export const getStaticPaths = (async () => {
	const hrefs: string[] = work.flatMap((experience: any) => experience.artifacts?.map((artifact: { href: string }) => artifact.href) ?? [])
	const paths = await Promise.all(
		hrefs.map(async (href) => ((await artifactThumbnail(href)) ? { params: { slug: artifactSlug(href) }, props: { href } } : null)),
	)
	return paths.filter((path) => path !== null)
}) satisfies GetStaticPaths

export const GET: APIRoute = async ({ props }) => {
	const bytes = await artifactThumbnail(props.href)
	return new Response(bytes, { headers: { 'Content-Type': 'image/webp' } })
}
