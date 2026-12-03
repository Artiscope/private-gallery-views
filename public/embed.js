/*
  Shows the gallery inside a page of your own website or Shopify store.

  A public show: paste these two lines where the room should appear.

    <div data-gallery-show="your-show-address"></div>
    <script src="https://YOUR-SITE/embed.js" async></script>

  Private views: make one page for them and paste these two lines into it.

    <div data-private-view></div>
    <script src="https://YOUR-SITE/embed.js" async></script>

  The links your staff send then point at that page, with the private code
  after a # (for example https://your-website/pages/private-view#CODE).
  The part after a # is never sent to your website's server or its visitor
  statistics, so the code stays private.

  The gallery opens inside a sealed frame, so it cannot clash with your
  website's own design, and it records nothing about your other visitors.
*/
(function () {
  var script = document.currentScript;
  var origin = script ? new URL(script.src).origin : '';
  var slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  var codePattern = /^[A-Za-z0-9]{22,64}$/;
  var frameStyle = 'display:block;width:100%;border:0;background:#1b1317;' +
    'aspect-ratio:16/10;min-height:520px;max-height:90vh;';

  function makeFrame(src, title) {
    var frame = document.createElement('iframe');
    frame.src = src;
    frame.title = title;
    frame.allow = 'fullscreen';
    frame.setAttribute('allowfullscreen', '');
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.style.cssText = frameStyle;
    return frame;
  }

  function mount(box) {
    if (box.getAttribute('data-gallery-ready')) return;
    var slug = (box.getAttribute('data-gallery-show') || '').trim();
    if (!slugPattern.test(slug)) return;
    box.setAttribute('data-gallery-ready', '1');
    var frame = makeFrame(origin + '/show/' + slug + '?embed=1', 'Gallery exhibition');
    frame.loading = 'lazy';
    box.innerHTML = '';
    box.appendChild(frame);
  }

  // The private code is whatever follows the # in the page address
  // (with or without "view=" in front).
  function privateCode() {
    var hash = decodeURIComponent((location.hash || '').replace(/^#/, '')).replace(/^view=/, '').trim();
    return codePattern.test(hash) ? hash : '';
  }

  function mountPrivate(box) {
    var code = privateCode();
    if (box.getAttribute('data-private-ready') === (code || 'none')) return;
    box.setAttribute('data-private-ready', code || 'none');
    box.innerHTML = '';
    if (!code) {
      var note = document.createElement('p');
      note.textContent = 'This page shows your private view when you open it from the link you were sent.';
      box.appendChild(note);
      return;
    }
    box.appendChild(makeFrame(origin + '/embed/view/' + code, 'Private view'));
  }

  function mountAll() {
    var boxes = document.querySelectorAll('[data-gallery-show]');
    for (var i = 0; i < boxes.length; i++) mount(boxes[i]);
    var priv = document.querySelectorAll('[data-private-view]');
    for (var j = 0; j < priv.length; j++) mountPrivate(priv[j]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
  // Opening a different private link on the same page swaps the view.
  window.addEventListener('hashchange', mountAll);
})();
