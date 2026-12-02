/**
 * Draws every engraved ocean on the site (the header, the 404, the /favorites
 * night sea) and sets it in motion: each [data-ocean] element carries its
 * config (see OceanConfig). With reduced motion: a single still frame.
 * Without JS, sea.tsx falls back to the prerendered /sea-ocean.svg.
 *
 * Redraws the ocean (ocean.ts) on a canvas laid exactly over the SVG, mapping
 * the SVG's viewBox + preserveAspectRatio "slice" onto the canvas by hand, so
 * the swells roll in toward you. Runs ~30fps, only while on screen, and only
 * once the page has loaded. The 404's bottle rides the surface: it rises,
 * falls and tilts with the water under it.
 */
import { type OceanConfig, OceanField } from './ocean'
import { paint, pinLight } from './palette'

const dark = window.matchMedia('(prefers-color-scheme: dark)')

function start(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('[data-ocean-canvas]')
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  const { ocean, box: BOX, align, color = paint('scene-ink') } = JSON.parse(root.dataset.ocean!) as OceanConfig
  // the ink is CSS (a var() that follows the colour scheme): the canvas resolves it to a colour it can stroke with
  let ink = ''
  const resolveInk = () => { canvas.style.color = color; ink = getComputedStyle(canvas).color }
  resolveInk()
  const alignMid = align.startsWith('xMid')
  const field = new OceanField(ocean)

  const bottle = root.querySelector<SVGGElement>('[data-bottle]')
  const tilt = bottle?.querySelector<SVGGElement>('[data-bottle-tilt]')
  const bLine = Number(bottle?.dataset.bottle), bX = Number(bottle?.dataset.x)
  const bScale = tilt?.getAttribute('transform')?.match(/scale\(([\d.]+)\)/)?.[1] ?? '1'
  const sink = Number(bottle?.dataset.sink ?? 0)
  // the homepage's sky wash (wash.ts): its fade starts at the visible top, wherever the crop puts it
  const skyWash = root.querySelector<SVGLinearGradientElement>('[data-wash-sky]')
  // ...and its sun glow, squashed to fade out by the visible top rather than being cut off there
  const glow = root.querySelector<SVGEllipseElement>('[data-wash-glow]')
  const glowRy = Number(glow?.getAttribute('ry'))

  // viewBox → canvas pixels, matching preserveAspectRatio "xMaxYMax slice" / "xMidYMax slice"
  let k = 1, tx = 0, ty = 0, dpr = 1
  // the slice of the viewBox actually on screen (a phone shows about a quarter of it), plus a little bleed
  const view = { from: 0, to: 0 }
  const resize = () => {
    const { width, height } = root.getBoundingClientRect()
    dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    k = Math.max(width / BOX.w, height / BOX.h)
    tx = alignMid ? (width - BOX.w * k) / 2 : width - BOX.w * k
    ty = height - BOX.h * k
    view.from = BOX.x - tx / k - 8
    view.to = BOX.x + (width - tx) / k + 8
    const top = Math.max(BOX.y, BOX.y - ty / k)
    if (skyWash) {
      const hz = Number(skyWash.getAttribute('y2'))
      skyWash.setAttribute('y1', String(Math.min(hz - 1, top)))
    }
    if (glow) glow.setAttribute('ry', String(Math.max(1, Math.min(glowRy, Number(glow.getAttribute('cy')) - top))))
  }
  resize()

  const draw = (t: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(k * dpr, 0, 0, k * dpr, (tx - BOX.x * k) * dpr, (ty - BOX.y * k) * dpr)
    ctx.strokeStyle = ink
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // batch by stroke width: one path per weight
    const paths = new Map<number, Path2D>()
    field.trace(t, ({ w, pts }) => {
      let p = paths.get(w)
      if (!p) paths.set(w, (p = new Path2D()))
      p.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1])
    }, view)
    for (const [w, p] of paths) {
      ctx.lineWidth = w
      ctx.stroke(p)
    }
    if (bottle && tilt) {
      const here = field.surface(bX, bLine, t)
      const slope = (field.surface(bX + 8, bLine, t).y - field.surface(bX - 8, bLine, t).y) / 16
      bottle.setAttribute('transform', `translate(${bX} ${(here.y + sink).toFixed(2)})`)
      tilt.setAttribute('transform', `rotate(${((Math.atan(slope) * 180) / Math.PI - 6).toFixed(2)}) scale(${bScale})`)
    }
  }

  let raf = 0, last = 0, t = 0
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    // ~30fps is plenty for swells, and halves the work
    if (now - last < 31) return
    t += Math.min(0.1, (now - last) / 1000)
    last = now
    draw(t)
  }
  draw(0)
  // re-fit (and redraw, so a still frame stays sharp) on resize; with reduced motion that's all we do
  new ResizeObserver(() => { resize(); draw(t) }).observe(root)
  dark.addEventListener('change', () => { resolveInk(); draw(t) })
  // paper is always light (the dark tokens are screen-only), so print in the light ink
  addEventListener('beforeprint', () => { ink = pinLight(color); draw(t) })
  addEventListener('afterprint', () => { resolveInk(); draw(t) })
  if (reduced) return
  // the still frame is already up; set it rolling once the page has loaded and gone quiet, so it never competes with loading
  whenIdle(() => new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0 }
  }).observe(root))
}

function whenIdle(fn: () => void) {
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 300))
  if (document.readyState === 'complete') idle()
  else addEventListener('load', idle, { once: true })
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
document.querySelectorAll<HTMLElement>('[data-ocean]').forEach(start)
