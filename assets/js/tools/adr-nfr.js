(function (root) {
  'use strict';
  var catalogue = [
    { id: 'performance', label: 'Performance', text: 'Example: For the agreed page set, LCP at the 75th percentile is under 2.5 seconds, measured from real-user field data over a rolling 28-day period. Define device, geography and minimum sample size.' },
    { id: 'availability', label: 'Availability', text: 'Example: The public site succeeds for at least 99.9% of eligible synthetic requests per calendar month, measured externally from agreed regions. Define exclusions and incident reporting.' },
    { id: 'accessibility', label: 'Accessibility', text: 'Example: Representative templates satisfy WCAG 2.2 AA, verified with automated checks plus keyboard and assistive-technology testing before release. Define the supported browser and assistive technology matrix.' },
    { id: 'security', label: 'Security', text: 'Example: Every protected API operation enforces server-side authorization; automated tests cover anonymous, authorized and unauthorized access before release.' },
    { id: 'recovery', label: 'Recovery', text: 'Example: Restore the agreed critical content from backup in a non-production exercise within 4 hours, with at most 24 hours of data loss. Define the services and data included.' },
    { id: 'seo', label: 'Search', text: 'Example: Every indexable template includes a canonical URL and the intended robots directive, verified by an automated crawl before launch.' },
    { id: 'observability', label: 'Observability', text: 'Example: Alert the on-call team when the 5xx rate exceeds an agreed threshold for 10 minutes; test notification delivery quarterly. Define the traffic denominator and low-volume behavior.' }
  ];
  function build(data, ids) {
    if (!(data.title || '').trim()) throw new Error('Enter a decision title.');
    if (!ids.every(function (id) { return catalogue.some(function (item) { return item.id === id; }); })) throw new Error('Unknown NFR selection.');
    var lines = ['# ' + data.title.trim(), '', '- Status: ' + data.status, '- Date: ' + (data.date || 'To be agreed'), '- Owners: ' + ((data.owners || '').trim() || 'To be agreed')];
    [['Context and problem', data.context], ['Options considered', data.options], ['Decision and rationale', data.decision], ['Consequences and follow-up', data.consequences]].forEach(function (section) {
      lines.push('', '## ' + section[0], '', (section[1] || '').trim() || 'To be completed.');
    });
    if (ids.length) {
      lines.push('', '## Illustrative non-functional requirements', '', 'Adapt and approve these examples before use.');
      catalogue.filter(function (item) { return ids.includes(item.id); }).forEach(function (item) { lines.push('', '### ' + item.label, '', item.text); });
    }
    return lines.join('\n') + '\n';
  }
  var api = { catalogue: catalogue, build: build };
  root.KJAdrNfr = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
