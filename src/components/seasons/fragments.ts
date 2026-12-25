/**
 * Each season's layer per scene, as a standalone SVG fragment: the decoration
 * (decor.ts), the flags it sets on the live scene (hide the gulls, light the
 * lamps), and the CSS it needs, inline. Prerendered to /seasons/<id>-<scene>.svg
 * (pages/seasons/[file].ts) and fetched on the day by seasons-client.ts, so
 * none of this weighs on the other 360-odd days.
 */
import * as d from './decor'
import type { Scene } from './calendar'
import css from './season.css?raw'
import { SEA_BOX } from '@/components/sea/ocean'
import { VIEW as NIGHT_VIEW } from '@/components/moonlit-sea/scene'
import { H, W } from '@/components/footer/family'
import sea from '@/components/sea/sea.module.css'
import night from '@/components/moonlit-sea/moonlit-sea.module.css'
import footer from '@/components/footer/footer.module.css'
import header from '@/components/header/header.module.css'

export type Flag = 'no-near-gulls' | 'no-far-gulls' | 'no-meteors' | 'lamps-on' | 'hearts'
export interface Layer { decor: string; flags?: Flag[] }

export const LAYERS: Record<string, Partial<Record<Scene, Layer>>> = {
  christmas: { sea: { decor: d.christmasSea(), flags: ['no-far-gulls'] }, footer: { decor: d.christmasFooter() } },
  'new-year': { night: { decor: d.newYearNight() }, footer: { decor: d.newYearFooter(), flags: ['lamps-on'] } },
  halloween: { sea: { decor: d.halloweenSea(), flags: ['no-near-gulls'] }, footer: { decor: d.halloweenFooter() } },
  birthday: { sea: { decor: d.birthdaySea() }, footer: { decor: d.birthdayFooter() } },
  n7: { sea: { decor: d.n7Sea() } },
  pirate: { sea: { decor: d.pirateSea() } },
  valentine: { sea: { decor: d.valentineSea(), flags: ['hearts'] } },
  pi: { sea: { decor: d.piSea(), flags: ['no-near-gulls', 'no-far-gulls'] } },
}

const VIEWS: Record<Scene, { box: string; className?: string }> = {
  sea: { box: `${SEA_BOX.x} ${SEA_BOX.y} ${SEA_BOX.w} ${SEA_BOX.h}` },
  night: { box: `${NIGHT_VIEW.x} ${NIGHT_VIEW.y} ${NIGHT_VIEW.w} ${NIGHT_VIEW.h}` },
  footer: { box: `0 0 ${W} ${H}`, className: 'season-footer-over' },
}

/**
 * Rules that reach into the live scenes (by their hashed class names). A flag
 * is a class on the scene's root (or, on /variations2, on its stage).
 */
const ROOT = ':is([data-season-scene], .v2-stage)'
export const sceneCss = `
.season-no-near-gulls .${sea.flock}:not(.${sea.far}):not(.season-own) { display: none }
.season-no-far-gulls .${sea.far} { display: none }
.season-no-meteors .${night.meteor} { display: none }
.season-lamps-on .${footer.lamp} { opacity: 1 }
${ROOT}:has(.${sea.sun}:hover) .season-sundecor { opacity: .75; transform: translateY(-10px) }
${ROOT}:has(.${sea.sun}:hover) .season-carve { fill: var(--season-candle); stroke: var(--season-candle) }
${ROOT}:has(.${sea.sun}:hover) .season-hat { transform: rotate(-26deg) translate(-4px, -3px) }
/* Valentine's: the dots that turn to hearts on hover (header + section titles) rest as hearts all day */
:root:has(.season-hearts) :is(.${header.title}, .section-title a) { font-variation-settings: 'ELSH' 75 }
`

const minify = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>])\s*/g, '$1').trim()
export const STYLE = minify(css + sceneCss)

export function fragment(id: string, scene: Scene) {
  const layer = LAYERS[id]?.[scene]
  if (!layer) return undefined
  const v = VIEWS[scene]
  return `<svg xmlns="http://www.w3.org/2000/svg" class="season-over ${v.className ?? ''}" viewBox="${v.box}" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" data-flags="${(layer.flags ?? []).join(' ')}">` +
    `<style>${STYLE}</style>${layer.decor}</svg>`
}
