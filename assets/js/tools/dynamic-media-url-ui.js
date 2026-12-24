(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('dmForm'); if (!form) return;
    var out = document.getElementById('dmOut'), h = root.KJTools.h, A = root.KJA;
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var e = form.elements, result = root.KJDynamicMedia.build({
          mode: e.mode.value, url: e.url.value.trim(), width: e.width.value, height: e.height.value,
          quality: e.quality.value, format: e.format.value, preset: e.preset.value, crop: e.crop.value, maxQuality: e.maxQuality.value, autoFormat: e.autoFormat.value, widths: e.widths.value
        });
        out.appendChild(A.codeBlock('Delivery URL', result.url, 'dynamic-media-url.txt'));
        if (result.srcset) out.appendChild(A.codeBlock('srcset candidates', result.srcset, 'dynamic-media-srcset.txt', 'Check the delivered dimensions and supply a sizes attribute appropriate to your layout.'));
        var preview = h('button', { type: 'button', class: 'btn ghost pc-sm', text: 'Load image preview from delivery host' });
        preview.addEventListener('click', function () {
          preview.disabled = true;
          var img = h('img', { alt: 'Dynamic Media image preview', referrerpolicy: 'no-referrer', style: 'max-width:100%;height:auto' });
          img.addEventListener('error', function () { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: 'The image could not be loaded. Check access, delivery URL and modifiers with your delivery administrator.' })); });
          img.src = result.url;
          out.appendChild(img);
        });
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'Preview sends a request to the delivery host. Signed URLs must be signed after modifiers are applied.' }));
        out.appendChild(preview);
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
