(function (root) {
  'use strict';
  var days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  function integer(v, name, min, max) {
    if (!/^\d+$/.test(String(v)) || Number(v) < min || Number(v) > max) throw new Error(name + ' must be a whole number from ' + min + ' to ' + max + '.');
    return Number(v);
  }
  function schedule(o, now) {
    var hour = integer(o.hour, 'Hour', 0, 23), minute = integer(o.minute, 'Minute', 0, 59);
    if (!['daily', 'weekly', 'monthly'].includes(o.frequency)) throw new Error('Choose a supported schedule.');
    var day = o.frequency === 'monthly' ? integer(o.day, 'Day of month', 1, 28) : null;
    if (o.frequency === 'weekly' && !days.includes(o.weekday)) throw new Error('Choose a weekday.');
    var fmt;
    try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: o.zone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); fmt.format(new Date()); }
    catch (e) { throw new Error('Enter a supported IANA timezone, for example Asia/Kolkata.'); }
    function parts(ms) {
      var p = {};
      fmt.formatToParts(new Date(ms)).forEach(function (item) { p[item.type] = item.value; });
      return p;
    }
    var expression = '0 ' + minute + ' ' + hour + ' ' + (o.frequency === 'monthly' ? day : o.frequency === 'daily' ? '*' : '?') + ' * ' + (o.frequency === 'weekly' ? o.weekday : '?');
    var after = now == null ? Date.now() : Number(now), start = Math.floor(after / 3600000) * 3600000, matches = [];
    if (!Number.isFinite(after)) throw new Error('Invalid preview start time.');
    for (var i = 0; i < 24 * 366 * 3 && matches.length < 10; i++) {
      var base = start + i * 3600000;
      var candidates = [0, 30, 59].map(function (offset) {
        var m = Number(parts(base + offset * 60000).minute);
        return (minute - (m - offset) + 120) % 60;
      }).filter(function (value, index, list) { return list.indexOf(value) === index; }).sort(function (a, b) { return a - b; });
      candidates.forEach(function (offset) {
        if (matches.length >= 10) return;
        var instant = base + offset * 60000;
        if (instant <= after) return;
        var p = parts(instant), weekday = p.weekday.toUpperCase();
        if (Number(p.hour) !== hour || Number(p.minute) !== minute) return;
        if (o.frequency === 'weekly' && weekday !== o.weekday) return;
        if (o.frequency === 'monthly' && Number(p.day) !== day) return;
        matches.push({ iso: new Date(instant).toISOString(), local: fmt.format(new Date(instant)) });
      });
    }
    if (matches.length !== 10) throw new Error('Could not find ten matching times within three years. Check the timezone and schedule.');
    return { expression: expression, times: matches };
  }
  var api = { schedule: schedule };
  root.KJQuartzCron = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
