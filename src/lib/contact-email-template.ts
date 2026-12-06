// The e-mail the contact form sends me. Email clients ignore most CSS, so it's
// a table layout with inline styles; the <style> block only adds dark mode
// for clients that support it (Apple Mail, iOS Mail).

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
  receivedAt: Date;
  // two-letter code from Cloudflare's CF-IPCountry header, if present
  country?: string | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const PAPER = "#f6f5f2";
const CARD = "#fefefe";
const INK = "#222222";
const MUTED = "#6b6b6b";
const RULE = "#e8e6e1";
const NAVY = "#002D62";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// names end up in the subject line, so no line breaks and nothing huge
function oneLine(value: string, max = 80): string {
  const line = value.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Los_Angeles",
    timeZoneName: "short",
  }).format(date);
}

// Cloudflare sends XX when it can't tell and T1 for Tor
function countryName(code: string | null | undefined): string | null {
  if (code === "T1") return "Tor";
  if (!code || !/^[A-Z]{2}$/.test(code) || code === "XX") return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

// blank lines become paragraphs and single line breaks become <br>; nothing
// is turned into a link, so a spammer's URLs stay plain text
function messageHtml(message: string): string {
  return message
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:1.6;color:${INK};" class="ink">${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`
    )
    .join("");
}

export function renderContactEmail({ name, email, message, receivedAt, country }: ContactMessage): RenderedEmail {
  const sender = oneLine(name);
  const subject = `Hello from website | ${sender}`;
  const when = formatDate(receivedAt);
  const from = countryName(country);
  const meta = [`Received ${when}`, from && `Country: ${from}`].filter((line): line is string => Boolean(line));
  const replyHref = `mailto:${encodeURIComponent(email).replace(/%40/g, "@")}?subject=${encodeURIComponent("Re: Hello from dustinschau.com")}`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(subject)}</title>
<style>
  @media (prefers-color-scheme: dark) {
    .paper { background: #141414 !important; }
    .card { background: #1d1d1d !important; border-color: #2c2c2c !important; }
    .ink { color: #ececec !important; }
    .muted { color: #a0a0a0 !important; }
    .rule { border-color: #2c2c2c !important; }
    .button { background: #ececec !important; }
    .button-label { color: #141414 !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${PAPER};" class="paper">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${PAPER};" class="paper">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td style="padding:0 4px 12px;font-family:${SANS};font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:${MUTED};" class="muted">
            dustinschau.com contact form
          </td>
        </tr>
        <tr>
          <td style="background:${CARD};border:1px solid ${RULE};border-radius:6px;padding:28px 28px 12px;" class="card">
            <h1 style="margin:0 0 4px;font-family:${SERIF};font-size:26px;font-weight:normal;line-height:1.25;color:${INK};" class="ink">${escapeHtml(sender)}</h1>
            <p style="margin:0 0 20px;font-family:${SANS};font-size:14px;line-height:1.5;">
              <a href="${escapeHtml(replyHref)}" style="color:${NAVY};text-decoration:none;" class="ink">${escapeHtml(email)}</a>
            </p>
            <div style="border-top:1px solid ${RULE};padding-top:20px;" class="rule">
              ${messageHtml(message)}
            </div>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;">
              <tr>
                <td style="background:${NAVY};border-radius:4px;" class="button">
                  <a href="${escapeHtml(replyHref)}" style="display:inline-block;padding:10px 18px;font-family:${SANS};font-size:14px;color:#ffffff;text-decoration:none;" class="button-label">Reply to ${escapeHtml(sender.split(" ")[0] || "them")}</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:12px 4px 0;font-family:${SANS};font-size:12px;line-height:1.5;color:${MUTED};" class="muted">
            ${meta.map(escapeHtml).join("<br>")}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;

  const text = [
    `${sender} <${email}>`,
    "",
    message.replace(/\r\n?/g, "\n").trim(),
    "",
    "—",
    "Sent from the dustinschau.com contact form",
    ...meta,
  ].join("\n");

  return { subject, html, text };
}
