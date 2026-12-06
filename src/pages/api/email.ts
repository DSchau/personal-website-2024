import { type APIRoute } from "astro";
import { Resend } from 'resend'
import { RESEND_API_KEY, TURNSTILE_SECRET_KEY } from "astro:env/server";
import { validateSender } from "../../lib/contact-email";
import { renderContactEmail } from "../../lib/contact-email-template";
import { TURNSTILE_FIELD, TURNSTILE_TEST_SECRET, verifyTurnstile } from "../../lib/turnstile";

const resend = new Resend(RESEND_API_KEY)

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const formData = await request.formData()
    const name = String(formData.get('name') ?? '').trim()
    const email = String(formData.get('email') ?? '').trim()
    const message = String(formData.get('message') ?? '').trim()

    if (!name || !email || !message) {
      return new Response(
        JSON.stringify({
          message: `Missing required field`
        }),
        {
          status: 400
        }
      )
    }

    // checked first, so bots are turned away before any DNS lookups
    const challenge = await verifyTurnstile({
      token: String(formData.get(TURNSTILE_FIELD) ?? ''),
      secret: TURNSTILE_SECRET_KEY ?? (import.meta.env.DEV ? TURNSTILE_TEST_SECRET : undefined),
      remoteip: request.headers.get('CF-Connecting-IP'),
    })

    if (!challenge.ok) {
      return new Response(JSON.stringify({
        error: challenge.error
      }), {
        status: challenge.status
      })
    }

    const sender = await validateSender(email)

    if (!sender.ok) {
      return new Response(JSON.stringify({
        error: sender.error
      }), {
        status: sender.status
      })
    }
    const { subject, html, text } = renderContactEmail({
      name,
      email: sender.email,
      message,
      receivedAt: new Date(),
      country: request.headers.get('CF-IPCountry'),
    })
    const { error } = await resend.emails.send({
      from: `Website Contact Form <website@dschau.dev>`,
      to: ['website@dustinschau.com'],
      replyTo: sender.email,
      subject,
      html,
      text,
    })
  
    if (error) {
      return new Response(JSON.stringify({
        error: 'Unable to send message right now'
      }), {
        status: 502
      })
    }
    return new Response(
      JSON.stringify({
        message: `I received your response. Thanks! Go ahead and navigate back now.`,
      }),
      {
        status: 200
      }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({
        message: e.message,
        stack: e.stack
      }),
      {
        status: 500
      }
    )
  }
}