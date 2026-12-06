import { type SubmitEvent, useState, useRef } from 'react'

import styles from './contact-form.module.css';
import { TURNSTILE_FIELD, TURNSTILE_SITE_KEY, TURNSTILE_TEST_SITE_KEY } from '../../lib/turnstile';

// The subset of the Turnstile API used here
// https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string
  getResponse(widgetId: string): string | undefined
  isExpired(widgetId: string): boolean
  reset(widgetId: string): void
}

declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

const SITE_KEY = import.meta.env.DEV ? TURNSTILE_TEST_SITE_KEY : TURNSTILE_SITE_KEY
const TOKEN_TIMEOUT_MS = 60_000

let turnstileScript: Promise<Turnstile> | null = null

// Loaded on first use rather than with the page, so visitors who never touch
// the form (and Lighthouse) don't pay for it
function loadTurnstile(): Promise<Turnstile> {
  turnstileScript ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not load'))
    script.onerror = () => reject(new Error('Turnstile did not load'))
    document.head.append(script)
  }).catch((error) => {
    // let a later attempt try again
    turnstileScript = null
    throw error
  })
  return turnstileScript
}

enum Status {
  idle = "IDLE",
  in_progress = "IN_PROGRESS",
  success = "SUCCESS",
  failed = "FAILED"
}

const delay = (duration: number) => new Promise(resolve => {
  setTimeout(resolve, duration)
})

export function ContactForm() {
  const [status, setStatus] = useState(Status.idle)
  // Turnstile is showing its checkbox
  const [needsCheck, setNeedsCheck] = useState(false)
  const formEl = useRef(null)
  const challengeEl = useRef<HTMLDivElement>(null)
  const widget = useRef<Promise<{ turnstile: Turnstile; id: string }> | null>(null)
  const tokenWaiters = useRef<Array<(token: string) => void>>([])

  // Renders the widget once. With appearance "interaction-only" it stays
  // hidden unless Cloudflare wants the visitor to click a checkbox
  function prepareWidget() {
    widget.current ??= loadTurnstile().then((turnstile) => {
      if (!challengeEl.current) throw new Error('Turnstile container is missing')
      const id = turnstile.render(challengeEl.current, {
        sitekey: SITE_KEY,
        action: 'contact',
        appearance: 'interaction-only',
        theme: 'auto',
        'before-interactive-callback': () => setNeedsCheck(true),
        'after-interactive-callback': () => setNeedsCheck(false),
        callback: (token: string) => {
          const waiters = tokenWaiters.current
          tokenWaiters.current = []
          waiters.forEach((resolve) => resolve(token))
        },
      })
      return { turnstile, id }
    }).catch((error) => {
      widget.current = null
      throw error
    })
    return widget.current
  }

  async function getToken(): Promise<{ token: string; reset: () => void }> {
    const { turnstile, id } = await prepareWidget()
    const reset = () => turnstile.reset(id)
    const current = turnstile.getResponse(id)
    if (current && !turnstile.isExpired(id)) return { token: current, reset }

    const token = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Turnstile timed out')), TOKEN_TIMEOUT_MS)
      tokenWaiters.current.push((value) => {
        clearTimeout(timer)
        resolve(value)
      })
    })
    return { token, reset }
  }

  async function submit(ev: SubmitEvent<HTMLFormElement>) {
    ev.preventDefault();

    setStatus(Status.in_progress)

    const formData = new FormData(ev.currentTarget)

    let response: Response
    try {
      const { token, reset } = await getToken()
      formData.set(TURNSTILE_FIELD, token)
      try {
        response = await fetch("/api/email", {
          method: 'POST',
          body: formData
        })
      } finally {
        // tokens are single use
        reset()
      }
    } catch {
      setStatus(Status.failed)
      return
    }

    if (response.ok) {
      setStatus(Status.success)
  
      await delay(5000)

      if (formEl && formEl.current) {
        (formEl.current as any).reset()
      }

      setStatus(Status.idle)
    } else {
      setStatus(Status.failed)
    }
  }

  const getButtonText = () => {
    switch (status) {
      case Status.success:
        return 'Message sent. Thanks!';
      case Status.failed:
          return 'Failed. E-mail me@dustinschau.com';
      case Status.in_progress:
        return needsCheck ? 'Tick the box above to send' : 'Sending message';
      default:
        return 'Send message'
    }
  }
  return (
    <form className={styles.container} name="contact-me" action="/api/email" method="POST" onSubmit={submit} onFocus={() => prepareWidget().catch(() => {})} ref={formEl}>
      <div className={`${styles.row} ${styles.fields}`}>
        <input name="name" type="text" placeholder="Your name" autoComplete="name" required />
        <input name="email" type="email" placeholder="Your e-mail" autoComplete="email" required />
      </div>
      <div className={styles.row}>
        <textarea name="message" className={styles.message} placeholder="Your message" required></textarea>
      </div>
      <div className={styles.challenge} ref={challengeEl}></div>
      <div className={styles.row}>
        <button className={styles.button} type="submit" disabled={status !== Status.idle} data-state={status}>
          {getButtonText()}
        </button>
      </div>
    </form>
  )
}
