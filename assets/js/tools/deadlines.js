/* AEM deadline calendar: pure functions for filtering events, counting days and writing an iCalendar (RFC 5545) file.
   The events come from _data/facts.yml (entries that have an event_date), embedded in the page at build time.
   Everything runs in the browser. No network, no stored data. */
(function (root) {
  'use strict';
  var DAY = 86400000;
  var CATEGORIES = ['AEMaaCS', 'AEM 6.5', 'EDS', 'Compliance', 'AI'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function str(x) { return typeof x === 'string' ? x : ''; }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }

  /* "2027-01-31" to UTC midnight in ms. NaN for anything that is not a real calendar date. */
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(s).trim());
    if (!m) return NaN;
    var y = +m[1], mo = +m[2] - 1, d = +m[3], t = Date.UTC(y, mo, d);
    var c = new Date(t);
    return c.getUTCFullYear() === y && c.getUTCMonth() === mo && c.getUTCDate() === d ? t : NaN;
  }
  function isoDate(ms) { var d = new Date(ms); return pad(d.getUTCFullYear(), 4) + '-' + pad(d.getUTCMonth() + 1, 2) + '-' + pad(d.getUTCDate(), 2); }
  /* A Date (or ms) to UTC midnight of the calendar day it shows in local time. */
  function localDay(d) { d = d instanceof Date ? d : new Date(d); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  /* Whole calendar days from one UTC-midnight time to another. Negative when `to` is earlier. */
  function daysBetween(from, to) { return Math.round((to - from) / DAY); }
  function formatDate(ms) { var d = new Date(ms); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }

  /* Turns the raw fact entries into a sorted list of events. Entries without a valid event_date are skipped. */
  function normalise(facts) {
    if (!Array.isArray(facts)) return [];
    var out = [];
    facts.forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      var time = parseDate(f.date || f.event_date);
      if (isNaN(time)) return;
      var label = str(f.label || f.event_date_label);
      out.push({
        id: str(f.id), time: time, date: isoDate(time), title: str(f.title || f.event_title), category: str(f.category || f.event_category),
        source: str(f.source), verified: str(f.verified || f.as_of), label: label, monthOnly: label !== ''
      });
    });
    return out.sort(function (a, b) { return a.time - b.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
  }

  /* options: { categories: [] (empty means all), upcomingOnly: bool, today: UTC-midnight ms }. Today counts as upcoming. */
  function filterEvents(events, options) {
    options = options || {};
    var cats = Array.isArray(options.categories) ? options.categories : [];
    return (Array.isArray(events) ? events : []).filter(function (e) {
      if (cats.length && cats.indexOf(e.category) < 0) return false;
      if (options.upcomingOnly && typeof options.today === 'number' && e.time < options.today) return false;
      return true;
    });
  }
  function categoriesIn(events) {
    var seen = {};
    (events || []).forEach(function (e) { seen[e.category] = true; });
    return CATEGORIES.filter(function (c) { return seen[c]; }).concat(Object.keys(seen).filter(function (c) { return CATEGORIES.indexOf(c) < 0 && c; }));
  }
  /* Month-only events have no single day, so they get no day count. */
  function daysRemaining(event, today) { return event.monthOnly ? null : daysBetween(today, event.time); }
  function describeDays(n) {
    if (n === null) return 'month only';
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return '1 day ago';
    return n > 0 ? 'in ' + n + ' days' : -n + ' days ago';
  }

  /* ---------- iCalendar ---------- */
  function escapeText(s) {
    return str(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
  }
  function octets(cp) { return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4; }
  /* Folds one content line at 75 octets (RFC 5545 section 3.1): CRLF plus one space for each continuation.
     Never splits a UTF-8 character. Returns the lines joined with CRLF. */
  function foldLine(line) {
    var out = [], cur = '', n = 0, limit = 75;
    for (var ch of str(line)) {
      var w = octets(ch.codePointAt(0));
      if (n + w > limit) { out.push(cur); cur = ' '; n = 1; limit = 75; }
      cur += ch; n += w;
    }
    out.push(cur);
    return out.join('\r\n');
  }
  function stamp(ms) {
    var d = new Date(ms);
    return pad(d.getUTCFullYear(), 4) + pad(d.getUTCMonth() + 1, 2) + pad(d.getUTCDate(), 2) + 'T' + pad(d.getUTCHours(), 2) + pad(d.getUTCMinutes(), 2) + pad(d.getUTCSeconds(), 2) + 'Z';
  }
  function compact(ms) { return isoDate(ms).replace(/-/g, ''); }

  /* options: { now: ms for DTSTAMP, reminderDays: number (0 or missing means no alarm), host: UID domain }.
     Month-only events are left out: an all-day entry on the first of the month would be misleading. */
  function buildIcs(events, options) {
    options = options || {};
    var now = typeof options.now === 'number' ? options.now : Date.now();
    var host = str(options.host) || 'iamkevaljoshi.github.io';
    var reminder = Math.floor(Number(options.reminderDays)) || 0;
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//iamkevaljoshi.github.io//AEM deadline calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:AEM deadlines'];
    (Array.isArray(events) ? events : []).forEach(function (e) {
      if (!e || e.monthOnly || isNaN(e.time)) return;
      var desc = e.title + '\n' + (e.category ? 'Category: ' + e.category + '\n' : '') + (e.source ? 'Source: ' + e.source + '\n' : '') + (e.verified ? 'Verified: ' + e.verified : '');
      lines.push('BEGIN:VEVENT', 'UID:' + (e.id || e.date) + '-' + e.date + '@' + host, 'DTSTAMP:' + stamp(now),
        'DTSTART;VALUE=DATE:' + compact(e.time), 'DTEND;VALUE=DATE:' + compact(e.time + DAY),
        'SUMMARY:' + escapeText(e.title), 'DESCRIPTION:' + escapeText(desc.replace(/\n$/, '')));
      if (e.source) lines.push('URL:' + e.source);
      lines.push('TRANSP:TRANSPARENT');
      if (reminder > 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapeText(e.title), 'TRIGGER:-P' + reminder + 'D', 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  var api = { CATEGORIES: CATEGORIES, parseDate: parseDate, isoDate: isoDate, localDay: localDay, daysBetween: daysBetween, formatDate: formatDate,
    normalise: normalise, filterEvents: filterEvents, categoriesIn: categoriesIn, daysRemaining: daysRemaining, describeDays: describeDays,
    escapeText: escapeText, foldLine: foldLine, buildIcs: buildIcs };
  root.KJDeadlines = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
