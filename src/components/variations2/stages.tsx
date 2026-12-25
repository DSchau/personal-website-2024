/**
 * /variations2 stages: the site's real, moving scenes, with a seasonal layer
 * (seasons/decor.ts) laid exactly over each one, as on the day. Flags are
 * classes on the stage (the same ones seasons-client.ts puts on a scene root).
 */
import { Sea } from '@/components/sea/sea.tsx'
import { MoonlitSea } from '@/components/moonlit-sea/moonlit-sea.tsx'
import { Footer } from '@/components/footer/footer.tsx'
import { SEA_BOX } from '@/components/sea/ocean'
import { VIEW as NIGHT_VIEW } from '@/components/moonlit-sea/scene'
import { H, W } from '@/components/footer/family'
import type { Flag } from '@/components/seasons/fragments'

const box = (b: { x: number; y: number; w: number; h: number }) => `${b.x} ${b.y} ${b.w} ${b.h}`

function Over({ viewBox, html, className = '' }: { viewBox: string; html: string; className?: string }) {
  return <svg className={`season-over ${className}`} viewBox={viewBox} preserveAspectRatio="xMaxYMax slice" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
}

const cls = (kind: string, flags: Flag[] = []) => ['v2-stage', `v2-${kind}`, ...flags.map(f => `season-${f}`)].join(' ')

export function SeaStage({ decor, flags }: { decor: string; flags?: Flag[] }) {
  return (
    <div className={cls('sea', flags)}>
      <Sea tinted />
      <Over viewBox={box(SEA_BOX)} html={decor} />
    </div>
  )
}

export function NightStage({ decor, flags }: { decor: string; flags?: Flag[] }) {
  return (
    <div className={cls('night', flags)}>
      <MoonlitSea />
      <Over viewBox={box(NIGHT_VIEW)} html={decor} className="v2-night-over" />
    </div>
  )
}

export function FooterStage({ decor, flags, updated, commits }: { decor: string; flags?: Flag[]; updated?: string; commits: number }) {
  return (
    <div className={cls('footer', flags)}>
      <Footer updated={updated} commits={commits} />
      <Over viewBox={`0 0 ${W} ${H}`} html={decor} className="season-footer-over" />
    </div>
  )
}
