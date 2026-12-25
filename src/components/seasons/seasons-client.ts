/**
 * Dresses the site for the day, by the visitor's own date: if a season
 * (calendar.ts) is on, fetches its prerendered layer for each scene on the
 * page (/seasons/<id>-<scene>.svg) and lays it over the live scene. Every
 * other day this is a date check and nothing more. `?season=<id>` previews one.
 */
import { SEASONS, seasonOn } from './calendar'
import { fillYear } from './year'

const asked = new URLSearchParams(location.search).get('season')
const season = asked ? SEASONS.find(s => s.id === asked) : seasonOn(new Date())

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
