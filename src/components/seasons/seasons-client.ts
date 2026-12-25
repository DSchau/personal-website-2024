/**
 * Dresses the site for the day, by the visitor's own date: if a season
 * (calendar.ts) is on, fetches its prerendered layer for each scene on the
 * page (/seasons/<id>-<scene>.svg) and lays it over the live scene. Every
 * other day this is a date check and nothing more. `?season=<id>` previews one.
 */
import { SEASONS, seasonOn } from './calendar'
import { fillYear } from './year'

// forgiving: `?season=New Years`, `newyear`, `Halloween` all match (case, spaces + punctuation ignored, any prefix of 3+)
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const asked = new URLSearchParams(location.search).get('season')
const season = asked
  ? SEASONS.find(s => key(s.id) === key(asked)) ?? SEASONS.find(s => key(asked).length > 2 && (key(s.id).startsWith(key(asked)) || key(asked).startsWith(key(s.id))))
  : seasonOn(new Date())
if (asked && !season) console.info(`?season: try one of ${SEASONS.map(s => s.id).join(', ')}`)

if (season) {
  for (const root of document.querySelectorAll<HTMLElement>('[data-season-scene]')) {
    const scene = root.dataset.seasonScene as (typeof season.scenes)[number]
    if (!season.scenes.includes(scene)) continue
    fetch(`/seasons/${season.id}-${scene}.svg`)
      .then(r => (r.ok ? r.text() : ''))
      .then(svg => {
        if (!svg.startsWith('<svg')) return
        root.insertAdjacentHTML('beforeend', svg)
        const layer = root.lastElementChild as SVGSVGElement
        for (const flag of layer.dataset.flags?.split(' ') ?? []) if (flag) root.classList.add(`season-${flag}`)
        fillYear(layer)
        // what the family wear goes into their figures, so it walks with them (family-walk.ts)
        for (const w of layer.querySelectorAll<SVGGElement>('[data-wear]')) root.querySelector(`[data-figure="${w.dataset.wear}"]`)?.append(w)
      })
      .catch(() => {})
  }
}
