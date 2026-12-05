(function (root) {
  'use strict';
  function init() {
    var form = document.getElementById('evForm'); if (!form) return;
    var h = root.KJTools.h, A = root.KJA, out = document.getElementById('evOut');
    form.addEventListener('submit', function (event) {
      event.preventDefault(); out.hidden = false; out.textContent = '';
      try {
        var e = form.elements, r = root.KJEventSimulator.inspect(e.payload.value, e.idPath.value, e.sourcePath.value);
        out.appendChild(h('h3', { text: 'Top-level fields (not schema validation)' }));
        out.appendChild(h('ul', null, r.schema.map(function (f) { return h('li', { text: f.key + ': ' + f.type }); })));
        out.appendChild(A.codeBlock('Example composite deduplication key', r.key, 'event-key.txt', 'Illustrative encoding only. Scope identifiers according to your provider and tenant; do not log sensitive event data.'));
        out.appendChild(h('h3', { text: 'Delivery scenarios' }));
        out.appendChild(h('p', { class: 'muted kt-hint', text: 'This local simulation assumes each first delivery completes successfully. The later and earlier events are fictional; no ordering field is inferred from your payload.' }));
        out.appendChild(h('div', { class: 'kt-table-wrap' }, h('table', { class: 'pc-table' },
          h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Arrival' }), h('th', { scope: 'col', text: 'Deduplication decision' }))),
          h('tbody', null, root.KJEventSimulator.simulate(r.source, r.id).map(function (item) { return h('tr', null, h('th', { scope: 'row', text: item.label }), h('td', { text: item.decision })); })))));
        out.appendChild(h('ol', null,
          h('li', { text: 'First delivery: verify authenticity and authorization; atomically claim the source and ID before applying the effect using a transaction or reliable workflow.' }),
          h('li', { text: 'Duplicate delivery: the same source and ID should be recognized by durable storage and must not repeat a completed effect. Concurrent duplicates need an atomic uniqueness constraint.' }),
          h('li', { text: 'Out-of-order delivery: a distinct ID does not imply a newer event. Compare a provider-defined version or sequence where available, or reconcile with the source of truth.' }),
          h('li', { text: 'Failure and retry: coordinate the claim and effect so a crash cannot silently discard work. Use an outbox or a provider-specific idempotency mechanism for external side effects.' })));
        out.appendChild(A.codeBlock('Handler skeleton (pseudocode)',
          'verifySignatureAndAuthorize(request)\nevent = parseAndValidate(request)\nkey = (event.source, event.id)\ntransaction:\n  if insertUniqueClaim(key) already exists:\n    return duplicate\n  applyTransactionalEffect(event)\n  recordOutboxForExternalEffects(event)\nacknowledgeOnlyAfterCommit()\n',
          'event-handler-pseudocode.txt', 'Illustrative pseudocode, not deployable code. Implement signature verification, retries, ordering and recovery for your provider.'));
      } catch (error) { out.appendChild(h('p', { class: 'pc-error', role: 'alert', text: error.message })); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
