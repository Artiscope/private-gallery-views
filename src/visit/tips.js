// Tooltips for every control over the room (owner's request, 4 December
// 2026): hover with a mouse, or move to it with the keyboard, and a small
// calm label says in words what it does. One label, placed just above the
// control (below it if there is no room), fading in after a short pause.
// Touch screens have no hover, so they never see it; icon buttons still
// carry their names for screen readers.

// What each control does, read from what it is and what it says now.
function tipFor(el) {
  if (el.dataset.tip) return el.dataset.tip;
  const act = el.dataset.act;
  const text = el.textContent.trim();
  const label = el.getAttribute('aria-label') || '';

  if (el.hasAttribute('data-heart') || act === 'keep') {
    return el.getAttribute('aria-pressed') === 'true' ? 'Remove this work from your shortlist' : 'Keep this work on your shortlist';
  }
  if (label === 'Zoom in') return 'Zoom in: step closer to see the detail';
  if (label === 'Zoom out') return 'Zoom out: step back from the work';
  if (el.dataset.home !== undefined) return `Try ${label.split(',')[0]} above the sofa`;
  if (el.dataset.go !== undefined) return el.hasAttribute('aria-current') ? 'You are standing at this work' : 'Walk straight to this work';
  if (el.dataset.contact === 'email') return 'Write an email about this work';
  if (el.dataset.contact === 'whatsapp') return 'Send a WhatsApp message about this work';
  if (el.hasAttribute('data-shortlist-link')) return 'See the works you have kept';

  switch (act) {
    case 'step-back': return text === 'Back to the gallery' ? 'Walk out of the living room, back into the gallery' : 'Move back from this work and look around the room';
    case 'begin': return 'Walk from work to work, in order';
    case 'free': return 'Explore the gallery at your own pace';
    case 'continue': return text === 'Begin the tour' ? 'Walk from work to work, in order' : 'Carry on with the tour where you left it';
    case 'leave-living': return 'Walk out of the living room, back into the gallery';
    case 'guide-done': return 'Hide these hints';
    case 'all': return 'See every work in this view and go straight to one';
    case 'all-close': return 'Close the list and stay at this work';
    // In the living room these read "Previous work" and "Next work".
    case 'previous': return text === 'Previous work' ? 'Show the previous work above the sofa' : 'Walk to the previous work';
    case 'next':
      if (text === 'Next work') return 'Show the next work above the sofa';
      return text === 'Return to the first work' ? 'Walk back to the first work' : 'Walk to the next work';
    case 'home': return text === 'Return to the gallery' ? 'Put the work back on the gallery wall' : 'See this work above a sofa in a living room';
    case 'gallery': return 'Walk back into the gallery';
    case 'more': return text === 'Less' ? 'Show fewer options' : 'More ways to look at this work';
    case 'scale': return el.getAttribute('aria-pressed') === 'true' ? 'Hide the figure' : 'Stand a figure beside the work, to show its size';
    case 'enquire': return 'Choose how to get in touch about this work';
    case 'call': return 'Ask for a phone call about this work';
    case 'reload': return 'Try loading the room again';
    default: break;
  }
  const href = el.getAttribute('href') || '';
  if (href.endsWith('/list')) return 'See all the works as a simple list';
  if (href.includes('/own-room')) return 'See this work on a photo of your own wall';
  if (el.target === '_blank') return 'Open the full details in a new tab';
  if (text === 'Return to the welcome') return 'Leave the gallery and go back to the welcome page';
  return '';
}

const DELAY = 350;

export function attachTips(root) {
  const tip = document.createElement('div');
  tip.className = 'room-tip';
  tip.setAttribute('role', 'tooltip');
  tip.id = 'room-tip';
  document.body.append(tip);
  let current = null;
  let timer = 0;

  const place = (el) => {
    const r = el.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const gap = 8;
    let top = r.top - t.height - gap;
    if (top < 8) top = r.bottom + gap;
    let left = r.left + r.width / 2 - t.width / 2;
    left = Math.max(8, Math.min(window.innerWidth - t.width - 8, left));
    tip.style.top = `${Math.round(top)}px`;
    tip.style.left = `${Math.round(left)}px`;
  };
  const show = (el) => {
    const text = tipFor(el);
    if (!text) { hide(); return; }
    current = el;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (current !== el || !el.isConnected || el.closest('[hidden]')) return;
      tip.textContent = text;
      place(el);
      tip.classList.add('room-tip--on');
      el.setAttribute('aria-describedby', 'room-tip');
    }, DELAY);
  };
  const hide = () => {
    clearTimeout(timer);
    current?.removeAttribute('aria-describedby');
    current = null;
    tip.classList.remove('room-tip--on');
  };

  const target = (e) => e.target.closest?.('button, a[href]');
  const over = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = target(e);
    if (el && el !== current) show(el);
  };
  const out = (e) => {
    const el = target(e);
    if (el && el === current && !el.contains(e.relatedTarget)) hide();
  };
  const focus = (e) => {
    const el = target(e);
    if (el && el.matches(':focus-visible')) show(el); else hide();
  };
  const key = (e) => { if (e.key === 'Escape') hide(); };
  // After a click the words on the button may change (More and Less, Keep):
  // hide, and let the next hover show the new meaning.
  root.addEventListener('pointerover', over);
  root.addEventListener('pointerout', out);
  root.addEventListener('focusin', focus);
  root.addEventListener('focusout', hide);
  root.addEventListener('click', hide);
  document.addEventListener('keydown', key);
  window.addEventListener('scroll', hide, true);
  return () => {
    hide();
    root.removeEventListener('pointerover', over);
    root.removeEventListener('pointerout', out);
    root.removeEventListener('focusin', focus);
    root.removeEventListener('focusout', hide);
    root.removeEventListener('click', hide);
    document.removeEventListener('keydown', key);
    window.removeEventListener('scroll', hide, true);
    tip.remove();
  };
}
