/**
 * Seasonal layers for /variations2: drawn in each live scene's own viewBox
 * (the homepage sea, the /favorites night, the footer's Golden Gate, the
 * /work trail), served as /seasons/<season>-<scene>.svg and laid over the
 * live scene on the day (seasons-client.ts), or by /variations2's stages.tsx.
 *
 * Same hand as the scenes: seeded, deterministic, ink on paper, hatching
 * for shade, paint() colours so dark mode follows. A little spot colour
 * (`--season-*`, set on the page) only where a holiday needs it, kept faint.
 */
import { paint } from '@/components/sea/palette'
import { SEA, flock } from '@/components/sea/scene'
import { BRIDGE, cableY } from '@/components/footer/bridge'
import { FAMILY, REST_X, midRidge, restFamily, restPose, shoulder } from '@/components/footer/family'
import seaStyles from '@/components/sea/sea.module.css'

const INK = paint('scene-ink')
const PAPER = paint('paper')
const STAR = paint('star')
const NIGHT = paint('night-ink')
const WATER = paint('water-ink')
export const C = {
  red: 'var(--season-red)',
  green: 'var(--season-green)',
  gold: 'var(--season-gold)',
  blue: 'var(--season-blue)',
  pink: 'var(--season-pink)',
  pumpkin: 'var(--season-pumpkin)',
  candle: 'var(--season-candle)',
}

const r = (n: number) => Math.round(n * 10) / 10
const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

const { hz: HZ, sun: SUN } = SEA
const NIGHT_HZ = 182

/** unique ids for clip paths drawn more than once */
let uid = 0

/* ---------------------------------------------------------------- shared bits */

/**
 * Falling snow: dots and six-armed flakes, each falling on its own cycle
 * (and swaying a little) from above the scene down to `to`, fading as it lands.
 */
function snow(seed: number, n: number, { x0 = 0, x1 = 1600, from, to, color = INK, big = 1 }: { x0?: number; x1?: number; from: number; to: number; color?: string; big?: number }) {
  const rnd = rng(seed)
  let out = ''
  for (let i = 0; i < n; i++) {
    const x = x0 + rnd() * (x1 - x0)
    const y = from - rnd() * 30
    const near = rnd()
    const s = (0.9 + near * 1.8) * big
    const dur = r(22 - near * 10 + rnd() * 6)
    const dx = r((rnd() - 0.5) * 50)
    const flake = rnd() < 0.55
      ? `<circle cx="${r(x)}" cy="${r(y)}" r="${r(s * 0.45)}" fill="${color}" stroke="none"/>`
      : `<path d="M${r(x - s)} ${r(y)}h${r(s * 2)}M${r(x - s / 2)} ${r(y - s * 0.87)}l${r(s)} ${r(s * 1.73)}M${r(x - s / 2)} ${r(y + s * 0.87)}l${r(s)} ${r(-s * 1.73)}" stroke="${color}" stroke-width="${r(0.35 + near * 0.3)}"/>`
    out += `<g class="season-fall" style="--dx:${dx}px;--dy:${r(to - y)}px;animation-duration:${dur}s;animation-delay:${r(-rnd() * dur)}s">` +
      `<g class="season-sway" style="animation-duration:${r(2.5 + rnd() * 3)}s;animation-delay:${r(-rnd() * 3)}s">${flake}</g></g>`
  }
  return out
}

/** confine the sun's decoration to the sky (the sea hides the sun's lower half; the decoration must match) */
const aboveHorizon = (id: string, inner: string) =>
  `<defs><clipPath id="${id}"><rect x="-100" y="-400" width="1800" height="${HZ + 400}"/></clipPath></defs>` +
  `<g clip-path="url(#${id})"><g class="season-sundecor"><g class="season-rise">${inner}</g></g></g>`

/** a firework: a ring of rays with bright tips, blooming after its launch streak climbs from the horizon */
function burst(seed: number, cx: number, cy: number, R: number, { color = INK, tip = color, base, dur = 9, delay = 0, rays = 22, glow = false }: { color?: string; tip?: string; base: number; dur?: number; delay?: number; rays?: number; glow?: boolean }) {
  const rnd = rng(seed)
  let d = '', dots = ''
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + rnd() * 0.15
    const len = R * (0.75 + rnd() * 0.25)
    const x0 = cx + Math.cos(a) * R * 0.28, y0 = cy + Math.sin(a) * R * 0.28
    // a little droop: the sparks fall as they fly out
    const x1 = cx + Math.cos(a) * len, y1 = cy + Math.sin(a) * len + R * 0.12
    d += `M${r(x0)} ${r(y0)}L${r(x1)} ${r(y1)}`
    dots += `<circle cx="${r(x1)}" cy="${r(y1)}" r="${r(0.9 + rnd() * 0.7)}"/>`
  }
  const timing = `animation-duration:${dur}s;animation-delay:${delay}s`
  const lx = cx + (rnd() - 0.5) * R
  return (
    `<path class="season-launch" d="M${r(lx)} ${base}Q${r((lx + cx) / 2)} ${r((base + cy) / 2)} ${cx} ${cy}" pathLength="100" stroke="${color}" stroke-width=".8" style="${timing}"/>` +
    `<g class="season-burst" style="${timing};transform-origin:${cx}px ${cy}px">` +
    // on the night sky, a paper glow fades the sky's rules behind it (like the stars + moon)
    (glow ? `<circle cx="${cx}" cy="${cy}" r="${r(R * 1.5)}" fill="url(#glow)" stroke="none"/>` : '') +
    `<path d="${d}" stroke="${glow ? NIGHT : color}" stroke-width="${glow ? 0.9 : 0.7}"/><g fill="${tip}" stroke="none">${dots}</g></g>`
  )
}

/** broken glints on the water under a firework, flashing with it */
function reflection(seed: number, cx: number, hz: number, { color = INK, dur = 9, delay = 0 }: { color?: string; dur?: number; delay?: number }) {
  const rnd = rng(seed)
  let d = ''
  for (let i = 0; i < 6; i++) {
    const y = hz + 3 + i * 3.2
    const x = cx + (rnd() - 0.5) * (10 + i * 6)
    const len = 3 + rnd() * 6
    d += `M${r(x - len / 2)} ${r(y)}h${r(len)}`
  }
  return `<path class="season-flash" d="${d}" stroke="${color}" stroke-width=".8" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
}

/** an engraved balloon: outline, a crescent of hatching on the shaded side, a knot and a wavy string */
function balloon(x: number, y: number, s: number, tint: string, string = 22) {
  const rx = 7 * s, ry = 8.8 * s
  let hatch = ''
  for (let yy = y - ry + 2; yy < y + ry; yy += 1.6 * s) {
    const half = rx * Math.sqrt(Math.max(0, 1 - ((yy - y) / ry) ** 2))
    hatch += `M${r(x + half * 0.25)} ${r(yy)}H${r(x + half)}`
  }
  const id = `season-b${uid++}`
  const by = y + ry
  return (
    `<clipPath id="${id}"><ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(rx)}" ry="${r(ry)}"/></clipPath>` +
    `<path d="M${r(x)} ${r(by + 1.4 * s)}c${r(-3 * s)} ${r(string * 0.3)} ${r(3 * s)} ${r(string * 0.6)} 0 ${r(string)}" stroke-width=".5"/>` +
    `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(rx)}" ry="${r(ry)}" fill="${PAPER}" stroke-width=".8"/>` +
    `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(rx)}" ry="${r(ry)}" fill="${tint}" opacity=".55" stroke="none" style="mix-blend-mode:var(--wash-blend)"/>` +
    `<path clip-path="url(#${id})" d="${hatch}" stroke-width=".45"/>` +
    `<path d="M${r(x - 1.4 * s)} ${r(by + 1.6 * s)}L${r(x)} ${r(by - 0.2)}L${r(x + 1.4 * s)} ${r(by + 1.6 * s)}Z" fill="${PAPER}" stroke-width=".6"/>` +
    // a glint of paper on the lit side
    `<path d="M${r(x - rx * 0.55)} ${r(y - ry * 0.25)}q${r(rx * 0.1)} ${r(-ry * 0.4)} ${r(rx * 0.45)} ${r(-ry * 0.5)}" stroke="${PAPER}" stroke-width="${r(1.2 * s)}"/>`
  )
}

/* ---------------------------------------------------------------- footer people */

const people = restFamily(REST_X)
const head = (id: string) => people.find(p => p.id === id)!.head
/** a paper halo first, then the ink: lifts small additions off the footer's hatching, like the family's own halo */
const haloed = (inner: string, w = 3) => `<g stroke="${PAPER}" stroke-width="${w}" fill="${PAPER}">${inner}</g><g>${inner}</g>`

/**
 * Something one of the family wears or carries, drawn around their head
 * (0, 0). seasons-client.ts moves it into their figure, where the walker
 * (family-walk.ts) sets --hx/--hy to the head's position every frame; until
 * then (and with no JS) it stands at the resting pose.
 */
const wear = (id: string, inner: string) => {
  const h = head(id)
  return `<g data-wear="${id}" style="transform:translate(calc(var(--hx, ${h.cx}) * 1px), calc(var(--hy, ${h.cy}) * 1px))">${inner}</g>`
}
/** a head at the origin, for drawing wear */
const at0 = (id: string) => ({ cx: 0, cy: 0, r: head(id).r })
/** a point of the resting pose, relative to someone's head */
const rel = (id: string, p: { x: number; y: number }) => ({ x: r(p.x - head(id).cx), y: r(p.y - head(id).cy) })

/** the big kid's free (front) hand, swinging at rest */
const bigHand = (() => {
  const i = FAMILY.findIndex(s => s.id === 'big')
  const sh = shoulder(FAMILY[i], restPose(REST_X + FAMILY[i].offset))
  return { x: sh.x + 1.3, y: sh.y + 5.5 }
})()

function santaHat({ cx, cy, r: R }: { cx: number; cy: number; r: number }) {
  const b = cy - R * 0.55
  return haloed(
    `<path d="M${r(cx - R * 1.05)} ${r(b)}Q${r(cx - R * 0.3)} ${r(cy - R * 2.6)} ${r(cx + R * 1.9)} ${r(cy - R * 1.6)}Q${r(cx + R * 0.8)} ${r(cy - R * 1.5)} ${r(cx + R * 1.05)} ${r(b)}Z" fill="${C.red}" stroke="${INK}" stroke-width=".6"/>` +
    `<path d="M${r(cx - R * 1.15)} ${r(b)}H${r(cx + R * 1.15)}" stroke="${INK}" stroke-width="${r(R * 0.7 + 0.8)}"/><path d="M${r(cx - R * 1.15)} ${r(b)}H${r(cx + R * 1.15)}" stroke="${PAPER}" stroke-width="${r(R * 0.7)}"/>` +
    `<circle cx="${r(cx + R * 1.9)}" cy="${r(cy - R * 1.6)}" r="${r(R * 0.42)}" fill="${PAPER}" stroke="${INK}" stroke-width=".5"/>`,
    1.4,
  )
}

function antlers({ cx, cy, r: R }: { cx: number; cy: number; r: number }) {
  const t = cy - R * 0.8
  return haloed(
    `<path d="M${r(cx - R * 0.5)} ${r(t)}l${r(-R * 0.4)} ${r(-R * 1.3)}l${r(-R * 0.5)} ${r(-R * 0.2)}M${r(cx - R * 0.78)} ${r(t - R * 0.9)}l${r(R * 0.1)} ${r(-R * 0.6)}` +
    `M${r(cx + R * 0.5)} ${r(t)}l${r(R * 0.4)} ${r(-R * 1.3)}l${r(R * 0.5)} ${r(-R * 0.2)}M${r(cx + R * 0.78)} ${r(t - R * 0.9)}l${r(-R * 0.1)} ${r(-R * 0.6)}" stroke="${INK}" stroke-width=".7" fill="none"/>`,
    1.6,
  )
}

function partyHat({ cx, cy, r: R }: { cx: number; cy: number; r: number }, tint: string, tilt = -10) {
  const b = cy - R * 0.7
  const id = `season-h${uid++}`
  const cone = `M${r(cx - R * 0.85)} ${r(b)}L${r(cx)} ${r(b - R * 2.4)}L${r(cx + R * 0.85)} ${r(b)}Z`
  let stripes = ''
  for (let k = -3; k < 4; k++) stripes += `M${r(cx - R * 2 + k * R * 0.75)} ${r(b)}l${r(R * 2)} ${r(-R * 2.4)}`
  return `<g transform="rotate(${tilt} ${cx} ${b})">` + haloed(
    `<clipPath id="${id}"><path d="${cone}"/></clipPath>` +
    `<path d="${cone}" fill="${tint}" stroke="${INK}" stroke-width=".6"/>` +
    `<path clip-path="url(#${id})" d="${stripes}" stroke="${INK}" stroke-width=".5" fill="none"/>` +
    `<path d="M${r(cx)} ${r(b - R * 2.4)}l-1 -1.6M${r(cx)} ${r(b - R * 2.4)}l0 -2M${r(cx)} ${r(b - R * 2.4)}l1 -1.6" stroke="${INK}" stroke-width=".5" fill="none"/>`,
    1.2,
  ) + `</g>`
}

/* ---------------------------------------------------------------- Christmas */

/**
 * Santa's team, tiny, facing right: the sleigh (Santa + sack), eight reindeer
 * in pairs, and Rudolph out front, whose nose is the scene's only red.
 */
function sleighTeam(color: string) {
  let d =
    // runners, curling up at the front
    `M0 6H20q4 0 4-4M3 4.6v1.4M15 4.6v1.4` +
    // Santa: body, head, hat
    `M10.5-1.6q.4-5 3-5q2.4 0 2.2 5`
  const body = `<path d="M2 4V-1q0-1.6 1.6-1.6H15l4.5 6.6Z" fill="${PAPER}"/>` +
    `<path d="M3.4-2.6q.4-5.6 4.4-5.2q2.4.4 1.6 5.2" fill="${PAPER}"/>` + // the sack
    `<circle cx="13.4" cy="-8.4" r="1.7" fill="${PAPER}"/><path d="M11.8-9.4l2.4-3.4l1.6 2.6" fill="${color}" stroke-width=".5"/>`
  // reins from the sleigh up the team
  d += `M18-.5Q60-4 95-3.6`
  const deer = (x: number, y: number, ph: number) => {
    const a = ph ? 1 : -1
    return `M${x} ${y}q4.5-2.4 9 0` + // back
      `M${x + 8} ${y}l${2 * a} 3M${x + 7} ${y}l${-1 * a} 3.2M${x + 1} ${y}l${-2 * a} 3M${x + 2} ${y}l${1 * a} 3.2` + // legs, mid-gallop
      `M${x + 9} ${y}l2.2-3.2l2.4.6` + // neck + head
      `M${x + 11.2} ${y - 3.2}l-.9-2.6l-1.3-.4M${x + 10.6} ${y - 4.8}l.3-1.2M${x + 11.4} ${y - 3.2}l1-2.4` // antlers
  }
  // each deer bobs on its own gallop, a beat behind the one in front, so the team ripples
  const gallop = (c: number, inner: string) => `<g class="season-gallop" style="animation-delay:${r(-0.6 + (5 - c) * 0.11)}s">${inner}</g>`
  let team = ''
  for (let c = 0; c < 4; c++) {
    const x = 30 + c * 14
    team += gallop(c, `<path d="${deer(x + 3, -2.6, (c + 1) % 2)}" opacity=".6"/><path d="${deer(x, 0, c % 2)}"/>`)
  }
  team += gallop(4, `<path d="${deer(88, -1.2, 0)}"/><circle cx="101.8" cy="-3.6" r="1.25" fill="${C.red}" stroke="none"/>`)
  return `<g class="season-gallop" style="animation-duration:1.3s">${body}<path d="${d}"/></g>${team}`
}

export const christmasSea = () =>
  snow(1225, 70, { from: 100, to: HZ - 2, color: INK }) +
  // the far flock's slot in the sky, taken by the sleigh
  `<g class="season-sleigh" stroke="${INK}" stroke-width=".7" stroke-linejoin="round"><g transform="translate(0 124) scale(.72)">${sleighTeam(INK)}</g></g>`

/** the footer's Golden Gate strung with lights; Santa hats on the family (the little one gets antlers) */
export function christmasFooter() {
  const { t1, t2, side } = BRIDGE
  const rnd = rng(1224)
  const groups = ['', '', '', '']
  const colors = [C.red, C.gold, C.green, C.blue]
  let i = 0
  for (let x = t1 - side + 8; x < t2 + side - 6; x += 11) {
    if (Math.abs(x - t1) < 6 || Math.abs(x - t2) < 6) continue
    const y = cableY(x) + 2.4
    groups[i % 4] += `<path d="M${r(x)} ${r(y - 2)}v1" stroke-width=".5"/><circle cx="${r(x)}" cy="${r(y + 0.4)}" r="1.25" fill="${colors[i % 4]}" stroke-width=".35"/>`
    i++
  }
  const lights = groups.map((g, k) => `<g class="season-twinkle" style="animation-delay:${r(-k * 0.9 - rnd())}s">${g}</g>`).join('')
  return (
    snow(1226, 45, { from: 0, to: 210, color: INK, big: 0.9 }) +
    `<g stroke="${INK}">${lights}</g>` +
    wear('dad', santaHat(at0('dad'))) + wear('mom', santaHat(at0('mom'))) + wear('big', santaHat(at0('big'))) + wear('little', antlers(at0('little')))
  )
}

/* ---------------------------------------------------------------- New Year's */

/** 3×5 dot-matrix digits, for the year spelled out in sparks */
const DIGITS: Record<string, string> = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111',
}

/**
 * The year in sparks. It's only known on the night (a build in January has to
 * be right next December), so every digit is drawn at each of the four places,
 * hidden, and year.ts shows the right one.
 */
function sparkYear(cx: number, cy: number, color: string) {
  const gap = 4.6, w = 3 * gap + 5
  let dots = ''
  for (let k = 0; k < 4; k++) {
    const x0 = cx - (4 * w) / 2 + k * w
    dots += `<g data-year-place="${k}">`
    for (const [n, bits] of Object.entries(DIGITS)) {
      dots += `<g data-digit="${n}" display="none">`
      bits.split('').forEach((on, j) => {
        if (on === '1') dots += `<circle cx="${r(x0 + (j % 3) * gap)}" cy="${r(cy + Math.floor(j / 3) * gap - 9)}" r="1.25"/>`
      })
      dots += `</g>`
    }
    dots += `</g>`
  }
  const timing = 'animation-duration:24s;animation-delay:2s'
  return `<path class="season-launch season-launch-late" d="M${cx + 30} ${NIGHT_HZ}Q${cx + 10} ${cy + 40} ${cx} ${cy}" pathLength="100" stroke="${color}" stroke-width=".8" style="${timing}"/>` +
    `<g class="season-year" fill="${color}" stroke="none" style="${timing};transform-origin:${cx}px ${cy}px">${dots}</g>`
}

const NIGHT_BURSTS = [
  { x: 420, y: 74, R: 34, dur: 9, delay: 0.5 },
  { x: 760, y: 52, R: 28, dur: 11, delay: 3 },
  { x: 1080, y: 84, R: 38, dur: 10, delay: 6 },
  { x: 230, y: 100, R: 22, dur: 13, delay: 8 },
  { x: 1520, y: 62, R: 30, dur: 12, delay: 1.5 },
  { x: 1190, y: 46, R: 20, dur: 8, delay: 4.5 },
]

export const newYearNight = () =>
  NIGHT_BURSTS.map((b, i) =>
    burst(31 + i, b.x, b.y, b.R, { color: STAR, tip: i % 2 ? C.gold : NIGHT, base: NIGHT_HZ, dur: b.dur, delay: b.delay, glow: true }) +
    reflection(71 + i, b.x, NIGHT_HZ, { color: STAR, dur: b.dur, delay: b.delay }),
  ).join('') + sparkYear(600, 82, C.gold)

/** fireworks over the bay; the tower lamps (normally a hover secret) burn all night; party hats */
export function newYearFooter() {
  const bursts = [
    { x: 1190, y: 74, R: 22, dur: 9, delay: 0 },
    { x: 1330, y: 52, R: 26, dur: 11, delay: 2.5 },
    { x: 1260, y: 110, R: 15, dur: 8, delay: 5 },
    { x: 1500, y: 92, R: 20, dur: 10, delay: 6.5 },
    { x: 1000, y: 96, R: 18, dur: 12, delay: 4 },
  ]
  const { x, y } = rel('big', bigHand)
  let sparks = ''
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2
    sparks += `M${r(x + 5 + Math.cos(a) * 1.4)} ${r(y - 7 + Math.sin(a) * 1.4)}l${r(Math.cos(a) * 2.6)} ${r(Math.sin(a) * 2.6)}`
  }
  return (
    bursts.map((b, i) => burst(91 + i, b.x, b.y, b.R, { color: INK, tip: C.gold, base: BRIDGE.water, dur: b.dur, delay: b.delay, rays: 18 }) +
      reflection(51 + i, b.x, BRIDGE.water + 1, { color: WATER, dur: b.dur, delay: b.delay })).join('') +
    wear('dad', partyHat(at0('dad'), C.gold, -8)) + wear('mom', partyHat(at0('mom'), C.blue, 6)) + wear('little', partyHat(at0('little'), C.pink, -4)) +
    // the big kid's sparkler
    wear('big',
      haloed(`<path d="M${r(x)} ${r(y)}L${r(x + 5)} ${r(y - 7)}" stroke="${INK}" stroke-width=".6"/>`, 1.6) +
      `<path class="season-twinkle" style="animation-duration:.4s" d="${sparks}" stroke="${C.gold}" stroke-width=".5"/>`)
  )
}

/* ---------------------------------------------------------------- Halloween */

/** a bat, mid-flap: scalloped wings around a small body */
const bat = (x: number, y: number, s: number) =>
  `M${r(x - 9 * s)} ${r(y)}q${r(3 * s)} ${r(-1 * s)} ${r(4 * s)} ${r(-4 * s)}q${r(1.5 * s)} ${r(2.4 * s)} ${r(4 * s)} ${r(1.6 * s)}l${r(1 * s)} ${r(-1.8 * s)}l${r(1 * s)} ${r(1.8 * s)}q${r(2.5 * s)} ${r(0.8 * s)} ${r(4 * s)} ${r(-1.6 * s)}q${r(1 * s)} ${r(3 * s)} ${r(4 * s)} ${r(4 * s)}` +
  `q${r(-2.4 * s)} ${r(-0.6 * s)} ${r(-3 * s)} ${r(1.4 * s)}q${r(-1.2 * s)} ${r(-1.4 * s)} ${r(-2.5 * s)} ${r(-0.2 * s)}q${r(-0.5 * s)} ${r(1.2 * s)} ${r(-1.5 * s)} ${r(1.2 * s)}q${r(-1 * s)} 0 ${r(-1.5 * s)} ${r(-1.2 * s)}q${r(-1.3 * s)} ${r(-1.2 * s)} ${r(-2.5 * s)} ${r(0.2 * s)}q${r(-0.6 * s)} ${r(-2 * s)} ${r(-3 * s)} ${r(-1.4 * s)}Z`

function bats(seed: number, n: number, y0: number) {
  const rnd = rng(seed)
  let out = ''
  for (let i = 0; i < n; i++) {
    const x = -i * (22 + rnd() * 18), y = y0 + (rnd() - 0.5) * 22
    out += `<g class="bob" style="animation-duration:${r(0.7 + rnd() * 0.6)}s;animation-delay:${r(-rnd())}s"><path d="${bat(x, y, 0.55 + rnd() * 0.35)}" fill="${INK}" stroke="none" style="animation-duration:${r(0.16 + rnd() * 0.1)}s"/></g>`
  }
  return out
}

/**
 * The sun as a jack-o'-lantern: ribs and a stem, triangle eyes and a gap-toothed
 * grin carved in. Hover and the carving lights up, candle-coloured.
 */
export function halloweenSea() {
  const { x, y, r: R } = SUN
  const ribs = [-0.62, -0.3, 0.3, 0.62].map(f => `M${x} ${y - R}Q${r(x + f * R * 1.5)} ${y} ${x} ${y + R}`).join('')
  const carve =
    `M${x - 24} ${y - 26}l8 -12l8 12Z` + `M${x + 8} ${y - 26}l8 -12l8 12Z` + // eyes
    `M${x - 4} ${y - 17}l4 -6l4 6Z` + // nose
    `M${x - 30} ${y - 12}q30 16 60 0l-4 9l-6-4l-6 5l-6-5l-6 5l-6-5l-6 5l-6-5l-6 4Z` // grin
  return aboveHorizon('season-jack',
    `<path d="${ribs}" stroke-width=".9"/>` +
    `<path d="M${x - 2} ${y - R + 1}q-1-8 5-12" stroke="${paint('grass-ink')}" stroke-width="3.2"/>` +
    `<path class="season-carve" d="${carve}" stroke-width=".8" stroke-linejoin="round"/>`,
  ) +
  `<g class="season-own ${seaStyles.flock}" style="animation-duration:38s;animation-delay:-14s">${bats(1031, 6, 132)}</g>`
}

/** a small pumpkin for the footer's grass */
function pumpkin(x: number, y: number, s: number) {
  const rx = 7 * s, ry = 5 * s
  return haloed(
    `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(rx)}" ry="${r(ry)}" fill="${C.pumpkin}" stroke="${INK}" stroke-width=".7"/>` +
    `<path d="M${r(x)} ${r(y - ry)}Q${r(x - rx * 0.9)} ${r(y)} ${r(x)} ${r(y + ry)}Q${r(x + rx * 0.9)} ${r(y)} ${r(x)} ${r(y - ry)}" stroke="${INK}" stroke-width=".5" fill="none"/>` +
    `<path d="M${r(x)} ${r(y - ry)}q-.4 ${r(-2.4 * s)} ${r(1.6 * s)} ${r(-3.4 * s)}" stroke="${paint('grass-ink')}" stroke-width="${r(1.4 * s)}" fill="none"/>`,
    1.6,
  )
}

const nearRidge = (x: number) => 282 + 8 * Math.sin(x * 0.003 + 0.5) + 4 * Math.sin(x * 0.012 + 4)

/**
 * Karl the Fog rolling in through the Golden Gate (it stops at the family's
 * hill), the little one in a ghost sheet, and pumpkins in the grass.
 */
export function halloweenFooter() {
  const rnd = rng(1031)
  let banks = '', rules = ''
  for (let i = 0; i < 16; i++) {
    const cx = 860 + rnd() * 820, cy = 192 + rnd() * 28
    banks += `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(60 + rnd() * 90)}" ry="${r(7 + rnd() * 9)}"/>`
  }
  for (let y = 190; y < 228; y += 4) {
    let x = 880 + rnd() * 40
    while (x < 1660) {
      const len = 20 + rnd() * 70
      rules += `M${r(x)} ${y + r(rnd() * 2)}h${r(len)}`
      x += len + 10 + rnd() * 50
    }
  }
  let hill = `M800 0H1700V${r(midRidge(1700) - 2)}`
  for (let x = 1700; x >= 800; x -= 10) hill += `L${x} ${r(midRidge(x) - 2)}`
  // the ghost: a sheet over the little one, hem fluttering
  const g = at0('little')
  const ground = midRidge(REST_X - 7) - head('little').cy
  const top = g.cy - g.r - 0.6, hemY = ground - 1.2, w = 4.6
  const sheet = `M${r(g.cx - g.r - 0.4)} ${r(g.cy)}Q${r(g.cx - g.r)} ${r(top)} ${r(g.cx)} ${r(top)}Q${r(g.cx + g.r)} ${r(top)} ${r(g.cx + g.r + 0.4)} ${r(g.cy)}` +
    `L${r(g.cx + w)} ${r(hemY)}q-1.1 -1.2 -2.3 0q-1.1 -1.2 -2.3 0q-1.1 -1.2 -2.3 0q-1.1 -1.2 -2.3 0Z`
  return (
    `<defs><filter id="season-fog" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>` +
    `<clipPath id="season-fog-clip"><path d="${hill}Z"/></clipPath></defs>` +
    `<g clip-path="url(#season-fog-clip)"><g class="season-fogroll">` +
    `<g fill="${PAPER}" stroke="none" filter="url(#season-fog)" opacity=".92">${banks}</g>` +
    `<path d="${rules}" stroke="${INK}" stroke-width=".4" opacity=".35"/></g></g>` +
    wear('little',
      haloed(`<path d="${sheet}" fill="${PAPER}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`, 2.4) +
      `<circle cx="-1.1" cy="-.2" r=".55" fill="${INK}" stroke="none"/><circle cx="1.1" cy="-.2" r=".55" fill="${INK}" stroke="none"/>`) +
    pumpkin(1338, nearRidge(1338) + 16, 1) + pumpkin(1352, nearRidge(1352) + 19, 0.7) + pumpkin(1488, nearRidge(1488) + 22, 1.15) + pumpkin(1574, nearRidge(1574) + 14, 0.8)
  )
}

/* ---------------------------------------------------------------- Oct 8 */

/** the sun in a party hat (hover: it tips it); balloons rising past the horizon */
export function birthdaySea() {
  const { x, y, r: R } = SUN
  const b = y - R + 3
  const cone = `M${x - 15} ${b}L${x} ${b - 42}L${x + 15} ${b}Z`
  let stripes = ''
  for (let k = -4; k < 5; k++) stripes += `M${x - 30 + k * 9} ${b}l30 -42`
  const hat =
    `<clipPath id="season-hat-clip"><path d="${cone}"/></clipPath>` +
    `<g class="season-hat" style="transform-origin:${x}px ${b}px">` +
    `<path d="${cone}" fill="${C.pink}" stroke-width="1.1" stroke-linejoin="round"/>` +
    `<path clip-path="url(#season-hat-clip)" d="${stripes}" stroke-width="1"/>` +
    `<path d="M${x} ${b - 42}l-4-4M${x} ${b - 42}l0-5.5M${x} ${b - 42}l4-4M${x} ${b - 42}l-5.5-1M${x} ${b - 42}l5.5-1" stroke-width="1.1"/>` +
    `<path d="M${x - 15} ${b}Q${x} ${b + 5} ${x + 15} ${b}" stroke-width=".8" stroke-dasharray="1.4 1.6"/></g>`
  const balloons = [
    { x: 1260, s: 1.1, t: C.pink, dur: 34, delay: -4 },
    { x: 1290, s: 0.9, t: C.gold, dur: 38, delay: -16 },
    { x: 1230, s: 0.8, t: C.blue, dur: 42, delay: -27 },
    { x: 1340, s: 0.7, t: C.green, dur: 46, delay: -9 },
    { x: 940, s: 0.6, t: C.red, dur: 52, delay: -36 },
  ]
  return (
    `<g stroke="${INK}">` + balloons.map(o =>
      `<g class="season-rise-balloon" style="animation-duration:${o.dur}s;animation-delay:${o.delay}s"><g class="season-sway" style="animation-duration:${r(o.dur / 9)}s">${balloon(o.x, HZ + 14, o.s, o.t)}</g></g>`).join('') +
    `</g>` + aboveHorizon('season-party', hat)
  )
}

/** bunting along the main span; the family with balloons, and one that got away (by the north tower) */
export function birthdayFooter() {
  const { t1, t2 } = BRIDGE
  const fills = [PAPER, C.pink, 'hatch', C.gold, C.blue]
  let flags = '', hatch = ''
  let i = 0
  for (let x = t1 + 12; x < t2 - 10; x += 12, i++) {
    const a = { x: x - 4.5, y: cableY(x - 4.5) + 0.4 }, b = { x: x + 4.5, y: cableY(x + 4.5) + 0.4 }
    const tip = { x, y: (a.y + b.y) / 2 + 8 }
    const d = `M${r(a.x)} ${r(a.y)}L${r(b.x)} ${r(b.y)}L${r(tip.x)} ${r(tip.y)}Z`
    const f = fills[i % fills.length]
    flags += `<path d="${d}" fill="${f === 'hatch' ? PAPER : f}" stroke-width=".45"/>`
    if (f === 'hatch') for (let k = 1; k < 4; k++) hatch += `M${r(a.x + k * 1.6)} ${r(a.y + 0.8)}L${r(tip.x + (k - 2) * 0.5)} ${r(tip.y - 2)}`
  }
  const { x: hx, y: hy } = rel('big', bigHand)
  // dad's wrist (he holds the little one's hand), relative to his head
  const { x: dx, y: dy } = rel('dad', { x: head('little').cx - 12, y: head('little').cy + 6 })
  return (
    `<g stroke="${INK}">${flags}<path d="${hatch}" stroke-width=".35"/></g>` +
    `<g stroke="${INK}">` +
    // the big kid's balloon, on a short string from his free hand
    wear('big',
      `<path d="M${r(hx)} ${r(hy)}Q${r(hx + 5)} ${r(hy - 10)} ${r(hx + 4)} ${r(hy - 21)}" stroke="${INK}" stroke-width=".5"/>` +
      `<g class="season-sway" style="animation-duration:3.4s" stroke="${INK}">${balloon(hx + 4, hy - 30, 0.7, C.pink, 0)}</g>`) +
    // dad carries the little one's, tied to his wrist
    wear('dad',
      `<path d="M${r(dx)} ${r(dy)}Q${r(dx - 4)} ${r(dy - 16)} ${r(dx - 1)} ${r(dy - 30)}" stroke="${INK}" stroke-width=".5"/>` +
      `<g class="season-sway" style="animation-duration:4.1s;animation-delay:-1s" stroke="${INK}">${balloon(dx - 1, dy - 39, 0.75, C.gold, 0)}</g>`) +
    `<g class="season-rise-balloon season-away" style="animation-duration:44s"><g class="season-sway" style="animation-duration:5s">${balloon(t2 + 26, 236, 0.75, C.blue, 16)}</g></g>` +
    `</g>`
  )
}

/* ---------------------------------------------------------------- others */

/** Talk Like a Pirate Day (Sep 19): a tall ship on the horizon, flying a very small Jolly Roger */
export function pirateSea() {
  const sx = 1420, sy = HZ + 1
  const sails = (mx: number, h: number, w: number) => {
    let out = ''
    for (let k = 0; k < 3; k++) {
      const top = sy - 8 - h + k * (h / 3), bot = top + h / 3 - 1.4
      const ww = w * (0.8 + k * 0.14)
      out += `M${r(mx - ww)} ${r(top)}Q${mx} ${r(top + 1.2)} ${r(mx + ww)} ${r(top)}L${r(mx + ww * 1.05)} ${r(bot)}Q${mx} ${r(bot + 2)} ${r(mx - ww * 1.05)} ${r(bot)}Z`
    }
    return out
  }
  let shade = ''
  for (let yy = sy - 46; yy < sy - 8; yy += 1.8) shade += `M${sx + 9} ${r(yy)}h7`
  return `<g class="season-drift" style="animation-duration:120s"><g class="season-rock" style="transform-origin:${sx}px ${sy}px" stroke="${WATER}">` +
    `<path d="M${sx - 34} ${sy - 6}l6 6H${sx + 26}l9-8H${sx + 18}l-1 2H${sx - 26}Z" fill="${WATER}" stroke-width=".6"/>` +
    `<path d="M${sx - 12} ${sy - 4}V${sy - 46}M${sx + 12} ${sy - 4}V${sy - 52}M${sx + 30} ${sy - 7}L${sx + 50} ${sy - 18}M${sx - 30} ${sy - 6}V${sy - 24}" stroke-width=".8"/>` +
    `<path d="${sails(sx - 12, 36, 10)}${sails(sx + 12, 42, 11)}" fill="${PAPER}" stroke-width=".7"/>` +
    `<path d="${shade}" stroke-width=".35" opacity=".5"/>` +
    `<path d="M${sx - 30} ${sy - 23}L${sx - 20} ${sy - 9}H${sx - 30}Z" fill="${PAPER}" stroke-width=".6"/>` +
    // the Jolly Roger: a flag of ink with a paper skull + crossbones
    `<path class="season-flag" style="transform-origin:${sx + 12}px ${sy - 52}px" d="M${sx + 12} ${sy - 52}h9l-1.2 3l1.2 3h-9Z" fill="${WATER}" stroke-width=".4"/>` +
    `<circle cx="${sx + 16}" cy="${sy - 49.6}" r="1.1" fill="${PAPER}" stroke="none"/><path d="M${sx + 14.2} ${sy - 47.4}l3.6 1.6M${sx + 17.8} ${sy - 47.4}l-3.6 1.6" stroke="${PAPER}" stroke-width=".45"/>` +
    `</g></g>`
}

/** Valentine's Day: two gulls fly off together, skywriting a heart */
export function valentineSea() {
  const x = 1330, y = 156
  const heart = `M${x} ${y}C${x - 6} ${y - 8} ${x - 30} ${y - 16} ${x - 28} ${y - 32}C${x - 26} ${y - 44} ${x - 8} ${y - 44} ${x} ${y - 30}C${x + 8} ${y - 44} ${x + 26} ${y - 44} ${x + 28} ${y - 32}C${x + 30} ${y - 16} ${x + 6} ${y - 8} ${x} ${y}`
  return `<defs><mask id="season-heart-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="400"><path class="season-skywrite" d="${heart}" pathLength="100" stroke="#fff" stroke-width="8" fill="none"/></mask></defs>` +
    `<g mask="url(#season-heart-draw)"><path class="season-puff" d="${heart}" stroke="${INK}" stroke-width="2.2" stroke-dasharray=".1 4.2" opacity=".4"/></g>` +
    `<g class="season-own ${seaStyles.flock}" style="animation-duration:62s;animation-delay:-12s">${flock(0, 116, 2, 214)}</g>`
}

/** Pi Day (Mar 14): the gulls fly in flocks of 3, 1, 4, 1, 5 */
export const piSea = () =>
  [3, 1, 4, 1, 5].map((n, i) =>
    `<g class="season-own ${seaStyles.flock}" style="animation-delay:${-24 + i * 4.5}s"><g transform="translate(0 ${[0, -8, 4, -12, 6][i]})">${flock(0, 140, n, 3141 + i)}</g></g>`,
  ).join('')

/**
 * N7 Day (Nov 7): a mass relay hangs in the sky past the sun, its rings
 * turning. Every so often the Normandy streaks in low over the water and
 * jumps, a flash of blue at the relay's core. A thin red stripe down its hull.
 */
export function n7Sea() {
  const cx = 1400, cy = 148
  const relay =
    `<g opacity=".8">` +
    // the two prongs, reaching back toward where ships come from
    `<path d="M${cx + 34} ${cy - 2}Q${cx} ${cy - 16} ${cx - 46} ${cy - 13}L${cx - 45} ${cy - 10}Q${cx} ${cy - 10} ${cx + 31} ${cy}Z" fill="${PAPER}" stroke-width=".7"/>` +
    `<path d="M${cx + 34} ${cy + 2}Q${cx} ${cy + 16} ${cx - 46} ${cy + 13}L${cx - 45} ${cy + 10}Q${cx} ${cy + 10} ${cx + 31} ${cy}Z" fill="${PAPER}" stroke-width=".7"/>` +
    `<path d="M${cx + 22} ${cy - 4.2}Q${cx} ${cy - 11} ${cx - 30} ${cy - 11}M${cx + 22} ${cy + 4.2}Q${cx} ${cy + 11} ${cx - 30} ${cy + 11}" stroke-width=".35"/>` +
    `<path d="M${cx + 31} ${cy}H${cx + 40}" stroke-width="1.2"/>` +
    // the core, and its two rings, turning
    `<radialGradient id="season-relay-glow"><stop offset="0" stop-color="${C.blue}" stop-opacity=".9"/><stop offset=".4" stop-color="${C.blue}" stop-opacity=".35"/><stop offset="1" stop-color="${C.blue}" stop-opacity="0"/></radialGradient>` +
    `<circle class="season-relay-flash" cx="${cx}" cy="${cy}" r="30" fill="url(#season-relay-glow)" stroke="none"/>` +
    `<g class="season-relay-rings" style="transform-origin:${cx}px ${cy}px"><ellipse cx="${cx}" cy="${cy}" rx="11" ry="3.4" stroke-width=".7"/><ellipse cx="${cx}" cy="${cy}" rx="3.4" ry="11" stroke-width=".5"/></g>` +
    `<circle cx="${cx}" cy="${cy}" r="3" fill="${C.blue}" stroke-width=".6"/>` +
    `</g>`
  // the Normandy, nose to the right
  const ship =
    `<path d="M0 0C-6-2.6-18-3.6-30-3L-40-6.4L-42.4-4.4L-38-.6L-42.4 3.6L-40 5.6L-30 2.6C-18 3.4-6 2 0 0Z" fill="${PAPER}" stroke-width=".6"/>` +
    `<path d="M-22-3L-32-9.6L-35-9.2L-29-3M-24 2.6L-34 8.6L-37 8L-30 2.6" fill="${PAPER}" stroke-width=".55"/>` +
    `<path d="M-6-.9L-28-1.7" stroke="${C.red}" stroke-width=".7"/>` +
    `<path d="M-2-.5l-4-.7" stroke-width=".9"/>` +
    `<g fill="${C.blue}" stroke="none"><circle cx="-42.6" cy="-5.4" r="1"/><circle cx="-42.6" cy="4.6" r="1"/></g>`
  return relay +
    `<g class="season-jump" style="--jx:${cx + 40}px"><g transform="translate(-60 ${cy + 22}) scale(.62)" stroke="${INK}" stroke-linejoin="round">${ship}</g></g>`
}
