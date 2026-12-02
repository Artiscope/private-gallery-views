/*
  Shopify (or any website) embed for a public show.
  Paste these two lines where the gallery room should appear:

    <div data-gallery-show="your-show-address"></div>
    <script src="https://YOUR-SITE/embed.js" async></script>

  The room opens inside a sealed frame, so it cannot clash with the shop's
  own design, and it records nothing about the shop's visitors.
*/
(function () {
  var script = document.currentScript;
  var origin = script ? new URL(script.src).origin : '';
  var slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

  function mount(box) {
    if (box.getAttribute('data-gallery-ready')) return;
    var slug = (box.getAttribute('data-gallery-show') || '').trim();
    if (!slugPattern.test(slug)) return;
    box.setAttribute('data-gallery-ready', '1');

    var frame = document.createElement('iframe');
    frame.src = origin + '/show/' + slug + '?embed=1';
    frame.title = 'Gallery exhibition';
    frame.loading = 'lazy';
    frame.allow = 'fullscreen';
    frame.setAttribute('allowfullscreen', '');
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.style.cssText = 'display:block;width:100%;border:0;background:#1b1317;' +
      'aspect-ratio:16/10;min-height:520px;max-height:90vh;';
    box.innerHTML = '';
    box.appendChild(frame);
  }

  function mountAll() {
    var boxes = document.querySelectorAll('[data-gallery-show]');
    for (var i = 0; i < boxes.length; i++) mount(boxes[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
})();
