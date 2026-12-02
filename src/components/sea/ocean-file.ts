import { compactPaths } from '@/components/footer/compact-path'
import { type OceanConfig, oceanSvg } from './ocean'
import { paint, schemeStyle } from './palette'

/**
 * An ocean's first frame as a standalone SVG file, for visitors without JS
 * (each scene shows it in a <noscript>; with JS, ocean-motion.ts draws it on
 * a canvas instead). Served as a cached file rather than inlined, so it
 * doesn't weigh down every page's HTML.
 */
export const oceanFile = ({ ocean, box, color = paint('scene-ink') }: Pick<OceanConfig, 'ocean' | 'box' | 'color'>) =>
  new Response(
    compactPaths(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" width="${box.w}" height="${box.h}">${schemeStyle()}` +
      `<g fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">${oceanSvg(ocean, 0)}</g></svg>`,
    ),
    { headers: { 'Content-Type': 'image/svg+xml' } },
  )
