/**
 * The illustrations' inks, papers and washes, for both colour schemes. The
 * scenes paint with `var(--…)` references (falling back to the light value),
 * so they follow the page's scheme: the same custom properties are set in
 * styles/variables.css (kept in sync by tests/palette.test.mjs). Standalone
 * SVG files (served as images, where the page's properties don't reach) carry
 * their own copy via `schemeStyle()`.
 *
 * Dark isn't a filter over the light drawing: the paper goes to night and the
 * ink to a warm off-white, and the washes, which multiply onto light paper,
 * are screened onto dark paper instead, in dusk colours, so they still only
 * tint the paper and leave the ink crisp.
 */
export const LIGHT = {
  paper: '#fefefe',
  'scene-ink': '#161616',
  'water-ink': '#1c294d',
  'grass-ink': '#34552b',
  'wash-sky': '#fbe7d6',
  'wash-sun': '#f4c3a0',
  'wash-water': '#e1ebee',
  'wash-grass': '#e6ecda',
  'sun-fill': '#f2bb93',
  'wash-blend': 'multiply',
  // the /favorites night: its sky's rules, the stars + moon, the glow that fades the rules around them, its sea
  'night-ink': '#161616',
  star: '#fefefe',
  glow: '#fefefe',
  'night-sea': '#161616',
} as const

export const DARK: Record<keyof typeof LIGHT, string> = {
  paper: '#111214',
  'scene-ink': '#e4dfd4',
  'water-ink': '#a9bdf0',
  'grass-ink': '#9cc48a',
  'wash-sky': '#5a2f55',
  'wash-sun': '#8a4a26',
  'wash-water': '#17385c',
  'wash-grass': '#1f4326',
  'sun-fill': '#d98552',
  'wash-blend': 'screen',
  'night-ink': '#34426e',
  star: '#fff4d6',
  glow: '#262d48',
  'night-sea': '#93a6d6',
}

export type SceneColor = keyof typeof LIGHT

/** a scene colour as a paint value that follows the page's scheme */
export const paint = (name: SceneColor) => `var(--${name}, ${LIGHT[name]})`

const decls = (p: Record<string, string>) => Object.entries(p).map(([k, v]) => `--${k}:${v}`).join(';')

/** a <style> for standalone SVG files: the palette, switched by the viewer's scheme */
export const schemeStyle = () =>
  `<style>:root{${decls(LIGHT)}}@media (prefers-color-scheme:dark){:root{${decls(DARK)}}}</style>`

/** a scene's markup with its paints pinned to the light values, for renderers without CSS (the OG card's satori/resvg) */
export const pinLight = (svg: string) =>
  svg.replace(/<style>.*?<\/style>/, '').replace(/var\(--[\w-]+, ([^)]+)\)/g, '$1')
