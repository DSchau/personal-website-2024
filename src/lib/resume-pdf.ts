import {
  LineCapStyle,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  rgb,
  setCharacterSpacing,
  type PDFFont,
  type PDFPage,
  type RGB,
} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { Lexer, type Token } from 'marked'

export interface ResumeRole {
  title: string
  employer: string
  location?: string
  date: string
  description?: string
  highlights?: string[]
}

export interface ResumeContact {
  label: string
  href: string
  icon: keyof typeof ICONS
}

// Lucide icons (ISC), 24×24 stroke paths
const ICONS = {
  email: ['M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M22 7l-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7'],
  website: ['M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0z', 'M12 2a14.5 14.5 0 0 0 0 20a14.5 14.5 0 0 0 0-20', 'M2 12h20'],
  linkedin: ['M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z', 'M2 9h4v12H2z', 'M6 4a2 2 0 1 1-4 0a2 2 0 1 1 4 0z'],
  github: [
    'M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5c.08-1.25-.27-2.48-1-3.5c.28-1.15.28-2.35 0-3.5c0 0-1 0-3 1.5c-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5c-.39.49-.68 1.05-.85 1.65c-.17.6-.22 1.23-.15 1.85v4',
    'M9 18c-4.51 2-5-2-7-2',
  ],
}

export interface ResumeInput {
  name: string
  headline: string
  location: string
  summary?: string
  contacts: ResumeContact[]
  roles: ResumeRole[]
  /** Geist Serif, used for the name and employer names */
  serifFont: ArrayBuffer | Uint8Array
  footer?: string
}

// US Letter
const PAGE_WIDTH = 612
const PAGE_HEIGHT = 792
const MARGIN_X = 54
const MARGIN_TOP = 50
const MARGIN_BOTTOM = 44

// Shrink type down to this fraction of the base size before dropping content
export const MIN_SCALE = 0.86
const SCALE_STEP = 0.01

const INK = rgb(0.133, 0.133, 0.133) // --text-color
const MUTED = rgb(0.4, 0.4, 0.4)
const FAINT = rgb(0.6, 0.6, 0.6)
const RULE = rgb(0.87, 0.87, 0.87)

interface Fonts {
  serif: PDFFont
  sans: PDFFont
  sansBold: PDFFont
}

interface Piece {
  text: string
  bold: boolean
  href?: string
}

interface Link {
  href: string
  x: number
  y: number
  width: number
  height: number
}

// Flatten inline markdown (bold, links, emphasis) into styled runs
function inlineRuns(markdown: string): Piece[] {
  const out: Piece[] = []
  const walk = (tokens: Token[], bold: boolean, href?: string) => {
    for (const token of tokens) {
      if (token.type === 'strong') walk(token.tokens ?? [], true, href)
      else if (token.type === 'link') walk(token.tokens ?? [], bold, token.href)
      else if ('tokens' in token && token.tokens?.length) walk(token.tokens, bold, href)
      else if ('text' in token) out.push({ text: decodeEntities(token.text), bold, href })
    }
  }
  walk(Lexer.lexInline(markdown), false)
  return out
}

function decodeEntities(text: string) {
  return smartQuotes(text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&'))
}

// Typographer's quotes: world's -> world’s, "x" -> “x”
function smartQuotes(text: string) {
  return text
    .replace(/'/g, '’')
    .replace(/(^|[\s(])"/g, '$1“')
    .replace(/"/g, '”')
}

// Standard 14 fonts only cover WinAnsi; swap anything else for a close glyph
const charsets = new WeakMap<PDFFont, Set<number>>()
function encodable(text: string, font: PDFFont) {
  let supported = charsets.get(font)
  if (!supported) charsets.set(font, (supported = new Set(font.getCharacterSet())))
  return Array.from(text)
    .map((char) => {
      if (supported.has(char.codePointAt(0)!)) return char
      if (/\s/.test(char)) return ' '
      return { '→': '->', '≈': '~', '×': 'x' }[char] ?? ''
    })
    .join('')
}

type Word = Piece[]

function toWords(pieces: Piece[]): Word[] {
  const words: Word[] = []
  let current: Word = []
  for (const piece of pieces) {
    const parts = piece.text.split(/(\s+)/)
    parts.forEach((part) => {
      if (part === '') return
      if (/^\s+$/.test(part)) {
        if (current.length) words.push(current)
        current = []
      } else {
        current.push({ ...piece, text: part })
      }
    })
  }
  if (current.length) words.push(current)
  return words
}

class Layout {
  y = PAGE_HEIGHT - MARGIN_TOP
  links: Link[] = []

  readonly fonts: Fonts
  readonly page: PDFPage | null

  constructor(fonts: Fonts, page: PDFPage | null) {
    this.fonts = fonts
    this.page = page
  }

  text(str: string, x: number, size: number, font: PDFFont, color: RGB, tracking = 0) {
    if (!this.page) return
    if (tracking) this.page.pushOperators(setCharacterSpacing(tracking))
    this.page.drawText(str, { x, y: this.y, size, font, color })
    if (tracking) this.page.pushOperators(setCharacterSpacing(0))
  }

  width(str: string, size: number, font: PDFFont, tracking = 0) {
    return font.widthOfTextAtSize(str, size) + tracking * str.length
  }

  link(href: string, x: number, width: number, size: number) {
    this.links.push({ href, x, y: this.y - size * 0.25, width, height: size * 1.15 })
  }

  // Draws wrapped rich text; `this.y` is the baseline of the first line on entry
  // and the baseline of the last line on exit
  paragraph(pieces: Piece[], x: number, maxWidth: number, size: number, leading: number, color: RGB) {
    const fontFor = (p: Piece) => (p.bold ? this.fonts.sansBold : this.fonts.sans)
    const words = toWords(
      pieces.map((p) => ({ ...p, text: encodable(p.text, fontFor(p)) })),
    )
    const wordWidth = (w: Word) => w.reduce((sum, p) => sum + this.width(p.text, size, fontFor(p)), 0)
    const space = this.width(' ', size, this.fonts.sans)

    const lines: Word[][] = []
    let line: Word[] = []
    let lineWidth = 0
    for (const word of words) {
      const w = wordWidth(word)
      if (line.length && lineWidth + space + w > maxWidth) {
        lines.push(line)
        line = []
        lineWidth = 0
      }
      lineWidth += (line.length ? space : 0) + w
      line.push(word)
    }
    if (line.length) lines.push(line)
    // no one-word last lines: pull a word down from the line above
    const last = lines.at(-1)!
    const prev = lines.at(-2)
    if (prev && prev.length > 2 && last.length === 1) {
      const moved = prev.pop()!
      if (wordWidth(moved) + space + wordWidth(last[0]) <= maxWidth) last.unshift(moved)
      else prev.push(moved)
    }

    lines.forEach((words, i) => {
      if (i > 0) this.y -= size * leading
      let cursor = x
      words.forEach((word, j) => {
        // a link's underline-free hit area should span the spaces inside it
        const prev = words[j - 1]?.at(-1)
        if (j > 0) {
          if (prev?.href && prev.href === word[0].href) this.link(prev.href, cursor, space, size)
          cursor += space
        }
        for (const piece of word) {
          const font = fontFor(piece)
          const w = this.width(piece.text, size, font)
          this.text(piece.text, cursor, size, font, color)
          if (piece.href) this.link(piece.href, cursor, w, size)
          cursor += w
        }
      })
    })
  }
}

interface Content {
  summary: Piece[] | null
  roles: { role: ResumeRole; description: Piece[] | null; highlights: Piece[][] }[]
}

// Lays out the whole page at `scale`. Returns the bottom y of the content so
// the caller can tell whether it fits. `extraGap` spreads leftover space
// between roles once a fit has been found.
function layout(input: ResumeInput, content: Content, fonts: Fonts, scale: number, page: PDFPage | null, extraGap = 0) {
  const s = scale
  const L = new Layout(fonts, page)
  const contentWidth = PAGE_WIDTH - MARGIN_X * 2
  const right = PAGE_WIDTH - MARGIN_X

  // Header: name and headline on the left, one row of contacts on the right
  const nameSize = 28 * s
  L.y -= nameSize * 0.75
  const nameTop = L.y
  L.text(input.name, MARGIN_X, nameSize, fonts.serif, INK)

  const headSize = 9.5 * s
  L.y -= headSize * 1.9
  L.text(encodable(`${input.headline} · ${input.location}`, fonts.sans), MARGIN_X, headSize, fonts.sans, MUTED)
  const headerBottom = L.y

  const contactSize = 8 * s
  const iconSize = contactSize * 1.05
  const iconGap = contactSize * 0.4
  const itemGap = contactSize * 1.5
  const items = input.contacts.map((c) => {
    const label = encodable(c.label, fonts.sans)
    return { ...c, label, width: iconSize + iconGap + L.width(label, contactSize, fonts.sans) }
  })
  // shares the name's baseline, clear of the headline
  L.y = nameTop
  let x = right - items.reduce((sum, item) => sum + item.width, 0) - itemGap * (items.length - 1)
  for (const item of items) {
    const iconTop = L.y + contactSize * 0.36 + iconSize / 2
    for (const path of ICONS[item.icon]) {
      page?.drawSvgPath(path, { x, y: iconTop, scale: iconSize / 24, borderColor: MUTED, borderWidth: 2, borderLineCap: LineCapStyle.Round })
    }
    L.text(item.label, x + iconSize + iconGap, contactSize, fonts.sans, MUTED)
    L.link(item.href, x, item.width, contactSize)
    x += item.width + itemGap
  }
  L.y = Math.min(L.y, headerBottom)

  const bodySize = 8.75 * s
  const leading = 1.42

  if (content.summary) {
    L.y -= bodySize * 2.4
    L.paragraph(content.summary, MARGIN_X, contentWidth, bodySize, leading, INK)
  }

  // Section label with a hairline running to the right margin
  const labelSize = 6.75 * s
  const tracking = 1.4 * s
  L.y -= 22 * s
  const label = 'EXPERIENCE'
  L.text(label, MARGIN_X, labelSize, fonts.sansBold, FAINT, tracking)
  const labelEnd = MARGIN_X + L.width(label, labelSize, fonts.sansBold, tracking) + 8 * s
  page?.drawLine({
    start: { x: labelEnd, y: L.y + labelSize * 0.33 },
    end: { x: right, y: L.y + labelSize * 0.33 },
    thickness: 0.5,
    color: RULE,
  })

  const employerSize = 12.5 * s
  const metaSize = 8.5 * s
  const bulletIndent = 11 * s

  // locations share a column, set clear of the widest date
  const dateColumn = Math.max(...content.roles.map(({ role }) => L.width(encodable(role.date.replace('-', '–'), fonts.sans), metaSize, fonts.sans)))

  content.roles.forEach(({ role, description, highlights }, i) => {
    L.y -= (i === 0 ? 20 : 21) * s + (i === 0 ? 0 : extraGap)

    // Employer (serif) · title, with dates right-aligned on the same baseline
    const employer = encodable(role.employer, fonts.serif)
    L.text(employer, MARGIN_X, employerSize, fonts.serif, INK)
    const titleX = MARGIN_X + L.width(employer, employerSize, fonts.serif) + 7 * s
    L.text(encodable(role.title, fonts.sans), titleX, metaSize + 0.5 * s, fonts.sans, MUTED)
    const date = encodable(role.date.replace('-', '–'), fonts.sans)
    const dateWidth = L.width(date, metaSize, fonts.sans)
    L.text(date, right - dateWidth, metaSize, fonts.sans, MUTED)
    if (role.location) {
      const loc = encodable(role.location, fonts.sans)
      const locWidth = L.width(loc, metaSize, fonts.sans)
      L.text(loc, right - dateColumn - locWidth - 12 * s, metaSize, fonts.sans, FAINT)
    }

    if (description) {
      L.y -= bodySize * 1.85
      L.paragraph(description, MARGIN_X, contentWidth, bodySize, leading, INK)
    }

    highlights.forEach((highlight, j) => {
      L.y -= bodySize * (j === 0 && description ? 1.65 : 1.55)
      page?.drawCircle({ x: MARGIN_X + 2.5 * s, y: L.y + bodySize * 0.32, size: 1.1 * s, color: FAINT })
      L.paragraph(highlight, MARGIN_X + bulletIndent, contentWidth - bulletIndent, bodySize, leading, INK)
    })
  })

  const bottom = L.y - bodySize * 0.3

  if (page && input.footer) {
    const footerSize = 6.75 * s
    const footer = encodable(input.footer, fonts.sans)
    page.drawText(footer, {
      x: PAGE_WIDTH / 2 - fonts.sans.widthOfTextAtSize(footer, footerSize) / 2,
      y: MARGIN_BOTTOM - 20,
      size: footerSize,
      font: fonts.sans,
      color: FAINT,
    })
  }

  return { bottom, links: L.links, roles: content.roles.length }
}

// Least valuable content first: the last highlight of the oldest role that
// still has any, then descriptions (oldest first), then whole roles
function trim(content: Content) {
  for (let i = content.roles.length - 1; i >= 0; i--) {
    if (content.roles[i].highlights.length) {
      content.roles[i].highlights.pop()
      return true
    }
  }
  for (let i = content.roles.length - 1; i >= 0; i--) {
    const role = content.roles[i]
    // keep a description on any role that would otherwise be just a header
    if (role.description && i > 0) {
      role.description = null
      return true
    }
  }
  if (content.roles.length > 1) {
    content.roles.pop()
    return true
  }
  if (content.summary) {
    content.summary = null
    return true
  }
  if (content.roles[0]?.description) {
    content.roles[0].description = null
    return true
  }
  return false
}

export interface ResumeResult {
  bytes: Uint8Array
  scale: number
  /** Highlights, descriptions, or roles dropped to fit the page */
  trimmed: number
}

export async function renderResume(input: ResumeInput): Promise<ResumeResult> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const fonts: Fonts = {
    serif: await doc.embedFont(input.serifFont, { subset: true }),
    sans: await doc.embedFont(StandardFonts.Helvetica),
    sansBold: await doc.embedFont(StandardFonts.HelveticaBold),
  }

  const content: Content = {
    summary: input.summary ? inlineRuns(input.summary) : null,
    roles: input.roles.map((role) => ({
      role,
      description: role.description ? inlineRuns(role.description) : null,
      highlights: (role.highlights ?? []).map(inlineRuns),
    })),
  }

  const floor = MARGIN_BOTTOM
  const fits = (scale: number) => layout(input, content, fonts, scale, null).bottom >= floor
  // Shed content until it fits at the smallest legible size...
  let trimmed = 0
  while (!fits(MIN_SCALE) && trim(content)) trimmed++
  // ...then use the largest size that fits
  let scale = 1
  while (scale > MIN_SCALE && !fits(scale)) scale = Math.max(MIN_SCALE, Math.round((scale - SCALE_STEP) * 100) / 100)

  // Spread leftover space between roles (capped) so the page doesn't end early
  const slack = layout(input, content, fonts, scale, null).bottom - floor
  const gaps = Math.max(content.roles.length - 1, 1)
  const extraGap = Math.max(0, Math.min(slack / gaps, 8 * scale))

  // Only ever one page: anything that can't fit has been trimmed above
  const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const { links } = layout(input, content, fonts, scale, page, extraGap)

  const annots = doc.context.obj(
    links.map((link) =>
      doc.context.register(
        doc.context.obj({
          Type: 'Annot',
          Subtype: 'Link',
          Rect: [link.x, link.y, link.x + link.width, link.y + link.height],
          Border: [0, 0, 0],
          A: { Type: 'Action', S: 'URI', URI: PDFString.of(link.href) },
        }),
      ),
    ),
  )
  page.node.set(PDFName.of('Annots'), annots)

  doc.setTitle(`${input.name} — Résumé`)
  doc.setAuthor(input.name)
  doc.setSubject(input.headline)
  doc.setCreator(input.footer ?? input.name)
  doc.setProducer('pdf-lib')

  return { bytes: await doc.save(), scale, trimmed }
}
