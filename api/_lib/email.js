// Sends an email through the chosen service. With no service switched on,
// nothing is sent; on this computer the email is saved as a preview file in
// .email-previews/ so its wording and look can be checked.
import { mkdirSync, writeFileSync } from 'node:fs';

export async function sendEmail({ to, subject, html, text, replyTo }) {
  const provider = process.env.EMAIL_PROVIDER;
  if (provider === 'resend' && process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html, text, reply_to: replyTo || undefined }),
    });
    if (!res.ok) throw new Error(`Email service said ${res.status}`);
    return { sent: true };
  }
  if (process.env.LOCAL_DEV === '1') {
    mkdirSync('.email-previews', { recursive: true });
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${subject.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.html`;
    writeFileSync(`.email-previews/${name}`, `<!-- To: ${to} | Subject: ${subject} -->\n${html}`);
    return { sent: false, preview: name };
  }
  return { sent: false };
}
