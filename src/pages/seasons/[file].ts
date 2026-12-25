import type { APIRoute, GetStaticPaths } from 'astro'
import { LAYERS, fragment } from '@/components/seasons/fragments'
import type { Scene } from '@/components/seasons/calendar'

export const prerender = true

/** one fragment per season + scene, e.g. /seasons/christmas-sea.svg */
export const getStaticPaths = (() =>
  Object.entries(LAYERS).flatMap(([id, scenes]) =>
    Object.keys(scenes).map(scene => ({ params: { file: `${id}-${scene}.svg` }, props: { id, scene: scene as Scene } })),
  )) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) =>
  new Response(fragment(props.id, props.scene), { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } })
