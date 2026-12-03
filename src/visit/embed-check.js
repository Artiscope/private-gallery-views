// A private view may be shown inside a frame only on the one website its
// company has named. This decides, from what the browser tells us about
// the page doing the framing. Nothing here touches the page itself.

// The address private views use when framed: /embed/view/<code>/...
export const EMBED_PREFIX = '/embed';

// `embedOrigin`: the company's website (for example https://example.com),
// or null when the company has none or the feature is switched off.
// `ancestorOrigins`: location.ancestorOrigins where the browser has it.
// `referrer`: document.referrer, which for a framed page is the framing page.
export function frameAllowed(embedOrigin, { ancestorOrigins = null, referrer = '' } = {}) {
  if (!embedOrigin) return false;
  let parents = [];
  if (ancestorOrigins && ancestorOrigins.length) parents = Array.from(ancestorOrigins);
  else {
    try { parents = [new URL(referrer).origin]; } catch { parents = []; }
  }
  // Every page above this one must be the company's own website.
  return parents.length > 0 && parents.every((o) => o === embedOrigin);
}

// The same page outside any frame, for "open it in its own window".
export const directPath = (pathname) => (pathname.startsWith(`${EMBED_PREFIX}/view/`) ? pathname.slice(EMBED_PREFIX.length) : pathname);
