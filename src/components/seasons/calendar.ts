/**
 * When each seasonal layer runs, by the visitor's own date (so a build in
 * January still dresses the site next December), and which scenes it dresses:
 * `sea` the homepage, `footer` every page, `night` /favorites. Kept tiny: it's
 * the only part that ships to every page (seasons-client.ts).
 */
export type Scene = 'sea' | 'footer' | 'night'
export interface Season { id: string; from: number; to: number; scenes: Scene[] }

/** dates as MMDD; a window that wraps the new year has `from` > `to` */
export const SEASONS: Season[] = [
  { id: 'valentine', from: 214, to: 214, scenes: ['sea'] },
  { id: 'pi', from: 314, to: 314, scenes: ['sea'] },
  { id: 'pirate', from: 919, to: 919, scenes: ['sea'] },
  { id: 'birthday', from: 1008, to: 1008, scenes: ['sea', 'footer'] },
  { id: 'halloween', from: 1024, to: 1031, scenes: ['sea', 'footer'] },
  { id: 'n7', from: 1107, to: 1107, scenes: ['sea'] },
  { id: 'christmas', from: 1201, to: 1226, scenes: ['sea', 'footer'] },
  { id: 'new-year', from: 1231, to: 101, scenes: ['night', 'footer'] },
]

export function seasonOn(date: Date): Season | undefined {
  const d = (date.getMonth() + 1) * 100 + date.getDate()
  return SEASONS.find(s => (s.from <= s.to ? d >= s.from && d <= s.to : d >= s.from || d <= s.to))
}
