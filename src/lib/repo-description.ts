import { nameToEmoji } from 'gemoji'
import { marked } from 'marked'

// GitHub repo descriptions are plain text that GitHub itself dresses up:
// :shortcode: emoji, plus the odd *emphasis* in mine. This renders both to
// inline HTML when the (prerendered) homepage builds. Unknown shortcodes are
// left as typed; raw HTML is escaped rather than passed through.
export function renderRepoDescription(description: string | null | undefined): string {
  if (!description) return ''

  const withEmoji = description.replace(/:([a-z0-9_+-]+):/gi, (match, name: string) => nameToEmoji[name.toLowerCase()] ?? match)
  const escaped = withEmoji.replace(/</g, '&lt;').replace(/>/g, '&gt;')

  return marked.parseInline(escaped, { async: false })
}
