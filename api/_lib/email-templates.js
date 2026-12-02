// The emails the site sends, in the gallery's own quiet style. Plain words,
// no images, no tracking. Every email also has a plain text version.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const site = () => process.env.SITE_URL || '';

function frame({ galleryName, heading, paragraphs, button, footer }) {
  const html = `<!doctype html><html lang="en-GB"><body style="margin:0;padding:0;background:#efe9df;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efe9df;padding:32px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#1b1317;color:#efe6d6;">
<tr><td style="padding:36px 40px 8px;font-family:Georgia,'Times New Roman',serif;font-size:15px;letter-spacing:2px;text-transform:uppercase;color:#efe6d6;">${esc(galleryName)}</td></tr>
<tr><td style="padding:24px 40px 8px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.15;color:#efe6d6;">${esc(heading)}</td></tr>
${paragraphs.map((p) => `<tr><td style="padding:12px 40px 0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#efe6d6;">${p}</td></tr>`).join('')}
${button ? `<tr><td style="padding:28px 40px 8px;"><a href="${esc(button.href)}" style="display:inline-block;background:#c9a35c;color:#1b1317;font-family:Arial,Helvetica,sans-serif;font-weight:bold;font-size:16px;text-decoration:none;padding:15px 28px;">${esc(button.label)}</a></td></tr>` : ''}
<tr><td style="padding:28px 40px 36px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#b3a895;">${footer}</td></tr>
</table></td></tr></table></body></html>`;
  return html;
}

const plain = (parts) => parts.filter(Boolean).join('\n\n');
const staffFooter = 'You are receiving this because you sent this private view.';

export function openedEmail({ galleryName, staffName, collector, viewingId }) {
  const href = `${site()}/staff/viewings/${viewingId}`;
  const subject = `${collector} has opened their private view`;
  return {
    subject,
    html: frame({
      galleryName, heading: `${collector} has opened their private view`,
      paragraphs: [`Hello ${esc(staffName)},`, `${esc(collector)} has just opened the private view you prepared. You can see which works they spend time with as they go.`],
      button: { href, label: 'See their activity' }, footer: staffFooter,
    }),
    text: plain([`Hello ${staffName},`, `${collector} has just opened the private view you prepared.`, `See their activity: ${href}`, staffFooter]),
  };
}

export function shortlistEmail({ galleryName, staffName, collector, viewingId, works }) {
  const href = `${site()}/staff/viewings/${viewingId}`;
  const list = works.map((w) => `${w.title} by ${w.artist}`);
  return {
    subject: `${collector} sent you their shortlist`,
    html: frame({
      galleryName, heading: `${collector} sent you their shortlist`,
      paragraphs: [`Hello ${esc(staffName)},`, `${esc(collector)} would like to discuss these works:`,
        list.map((l) => `&middot;&nbsp;${esc(l)}`).join('<br>')],
      button: { href, label: 'See their activity' }, footer: staffFooter,
    }),
    text: plain([`Hello ${staffName},`, `${collector} would like to discuss these works:`, list.map((l) => `- ${l}`).join('\n'), `See their activity: ${href}`, staffFooter]),
  };
}

const TIMES = { morning: 'in the morning', afternoon: 'in the afternoon', evening: 'in the evening' };

export function callRequestEmail({ galleryName, staffName, collector, viewingId, phone, preferredTime, work }) {
  const href = `${site()}/staff/viewings/${viewingId}`;
  const about = work ? `${work.title} by ${work.artist}` : null;
  return {
    subject: `${collector} would like a call`,
    html: frame({
      galleryName, heading: `${collector} would like a call`,
      paragraphs: [`Hello ${esc(staffName)},`,
        `${esc(collector)} asked you to call them ${esc(TIMES[preferredTime] || '')}${about ? `, about ${esc(about)}` : ''}.`,
        `Phone: <a href="tel:${esc(phone.replace(/[^\d+]/g, ''))}" style="color:#c9a35c;">${esc(phone)}</a>`],
      button: { href, label: 'See their activity' }, footer: staffFooter,
    }),
    text: plain([`Hello ${staffName},`, `${collector} asked you to call them ${TIMES[preferredTime] || ''}${about ? `, about ${about}` : ''}.`, `Phone: ${phone}`, `See their activity: ${href}`, staffFooter]),
  };
}

export function signInEmail({ galleryName, staffName, link }) {
  return {
    subject: `Your sign-in link for ${galleryName}`,
    html: frame({
      galleryName, heading: 'Your sign-in link',
      paragraphs: [`Hello ${esc(staffName)},`, 'Select the button below to sign in to your private views. The link works once and expires in an hour.'],
      button: { href: link, label: 'Sign in' },
      footer: 'If you did not ask to sign in, you can ignore this email. Nobody can sign in without this link.',
    }),
    text: plain([`Hello ${staffName},`, `Sign in to your private views: ${link}`, 'The link works once and expires in an hour. If you did not ask to sign in, you can ignore this email.']),
  };
}
