/* Database toolkit logic: connection pool sizing (HikariCP and PgBouncer), PostgreSQL EXPLAIN (FORMAT JSON)
   analysis, and an Oracle to PostgreSQL SQL scanner. Pure functions, no DOM, nothing is uploaded. */
(function (root) {
  'use strict';

  var fmtNum = function (n) { return Number.isFinite(n) ? String(Math.round(n * 100) / 100) : '-'; };

  /* =====================================================================
     1. Connection pool sizing
     Sources: HikariCP README (defaults, maxLifetime, keepaliveTime), HikariCP "About Pool Sizing"
     (connections = core_count * 2 + effective_spindle_count), PostgreSQL docs (max_connections,
     superuser_reserved_connections), PgBouncer docs (pool_mode, default_pool_size is per user/database pair,
     max_client_conn, max_db_connections, max_prepared_statements) and Little's law (L = lambda * W).
     ===================================================================== */
  function num(v) { if (v === '' || v == null) return NaN; return Number(v); }

  function sizePool(o) {
    var errors = [];
    function field(label, v, min, max, integer) {
      var n = num(v);
      if (!Number.isFinite(n)) { errors.push(label + ' must be a number.'); return null; }
      if (integer && Math.floor(n) !== n) { errors.push(label + ' must be a whole number.'); return null; }
      if (n < min || n > max) { errors.push(label + ' must be between ' + min + ' and ' + max + '.'); return null; }
      return n;
    }
    var inst = field('App instances', o.instances, 1, 5000, true);
    var surge = field('Extra instances during a rolling deploy', o.surge == null || o.surge === '' ? 0 : o.surge, 0, 5000, true);
    var rps = field('Peak database requests per second per instance', o.rps, 0.001, 1e6, false);
    var hold = field('Connection hold time per request (ms)', o.holdMs, 0.1, 3.6e6, false);
    var head = field('Headroom factor', o.headroom == null || o.headroom === '' ? 1.25 : o.headroom, 1, 10, false);
    var cores = field('Database CPU cores', o.cores, 1, 4096, false);
    var spindles = field('Effective spindle count', o.spindles == null || o.spindles === '' ? 0 : o.spindles, 0, 4096, false);
    var maxConn = field('max_connections', o.maxConn == null || o.maxConn === '' ? 100 : o.maxConn, 1, 100000, true);
    var reserved = field('Connections used by other clients', o.reserved == null || o.reserved === '' ? 3 : o.reserved, 0, 100000, true);
    var connTimeout = field('Connection timeout (ms)', o.connTimeout == null || o.connTimeout === '' ? 30000 : o.connTimeout, 250, 3.6e6, true);
    var life = o.lifeSec == null || o.lifeSec === '' ? 0 : field('Infrastructure connection limit (seconds)', o.lifeSec, 0, 86400 * 30, false);
    var pooler = !!o.pooler, mode = o.mode || 'transaction', pairs = 1, txMs = null;
    if (pooler) {
      if (['transaction', 'session', 'statement'].indexOf(mode) < 0) errors.push('Pool mode must be session, transaction or statement.');
      pairs = field('User and database pairs', o.pairs == null || o.pairs === '' ? 1 : o.pairs, 1, 1000, true);
      txMs = o.txMs == null || o.txMs === '' ? null : field('Time inside transactions per request (ms)', o.txMs, 0.1, 3.6e6, false);
    }
    if (errors.length) return { errors: errors };
    if (reserved >= maxConn) return { errors: ['Connections used by other clients must be lower than max_connections.'] };

    var findings = [];
    var littleConc = rps * hold / 1000;                       // Little's law: average connections in use per instance
    var demandPer = Math.max(1, Math.ceil(littleConc * head));
    var peakInst = inst + surge;
    var ideal = Math.max(1, Math.ceil(cores * 2 + spindles)); // HikariCP / PostgreSQL project starting point
    var budget = maxConn - reserved;
    var stats = { littleConc: littleConc, demandPer: demandPer, ideal: ideal, budget: budget, instances: inst, peakInstances: peakInst };
    var appPool, serverTotal = null, pgb = null;

    if (hold >= 500) findings.push({ level: 'info', rule: 'Long hold time', message: 'Each request holds a connection for ' + fmtNum(hold) + ' ms. Check for remote calls, file work or waiting on other systems inside the transaction, because the connection is idle while the application does that.' });

    if (!pooler) {
      var hardPer = Math.floor(budget / peakInst);
      stats.hardPer = hardPer;
      if (hardPer < 1) {
        findings.push({ level: 'error', rule: 'Not enough connection slots', message: peakInst + ' instances cannot each have one connection when only ' + budget + ' slots are free. Add a pooler such as PgBouncer, reduce instances, or raise max_connections after checking memory.' });
        appPool = 1;
      } else {
        appPool = Math.max(1, Math.min(demandPer, hardPer));
        if (demandPer > hardPer) findings.push({ level: 'warn', rule: 'Demand exceeds the connection budget', message: 'Your load needs about ' + demandPer + ' connections per instance, but only ' + hardPer + ' fit within max_connections. Requests will wait for a connection. Use a pooler, shorten the hold time, or lower the instance count.' });
      }
      serverTotal = appPool * peakInst;
      stats.serverTotal = serverTotal;
      if (serverTotal > ideal * 2) findings.push({ level: 'warn', rule: 'Far above the formula', message: 'The pools can open ' + serverTotal + ' connections, more than twice the formula value of ' + ideal + ' (cores x 2 + spindles). Connections beyond what the database can execute at once only add contention. Load test between ' + Math.max(1, Math.floor(ideal / peakInst)) + ' and ' + appPool + ' per instance.' });
      else if (serverTotal > ideal) findings.push({ level: 'info', rule: 'Above the formula', message: 'The pools can open ' + serverTotal + ' connections against a formula value of ' + ideal + '. The formula is a starting point, so load test around it.' });
      if (serverTotal > 0.8 * budget) findings.push({ level: 'warn', rule: 'Close to max_connections', message: 'Pools can use ' + serverTotal + ' of ' + budget + ' available slots (' + Math.round(100 * serverTotal / budget) + '%). Monitoring, migrations and failover bursts also need slots.' });
    } else {
      appPool = demandPer;                                      // client side connections to PgBouncer are cheap
      var clients = appPool * peakInst;
      var txHold = txMs == null ? hold : txMs;
      var serverDemand = Math.max(1, Math.ceil(rps * inst * txHold / 1000 * head));
      stats.clients = clients; stats.serverDemand = serverDemand;
      var target;
      if (mode === 'session') {
        target = clients;
        findings.push({ level: 'warn', rule: 'Session pooling does not multiplex', message: 'In session mode a server connection is held for as long as the client stays connected, so ' + clients + ' client connections need ' + clients + ' server connections. Use it only when you need session features. Use transaction mode to share connections.' });
      } else {
        target = Math.min(budget, Math.max(1, Math.min(serverDemand, ideal)));
        if (serverDemand > ideal) findings.push({ level: 'info', rule: 'Queueing in PgBouncer', message: 'Transaction demand of about ' + serverDemand + ' is above the formula value of ' + ideal + ', so the tool caps server connections at ' + target + ' and lets clients queue in PgBouncer, which is cheaper than contention in Postgres.' });
        if (mode === 'transaction') findings.push({ level: 'info', rule: 'Transaction mode limits', message: 'Transaction pooling does not support SET or RESET, LISTEN, WITH HOLD cursors, PREPARE or DEALLOCATE, session-level advisory locks, or PRESERVE and DELETE ROWS temp tables (PgBouncer feature map).' });
        else findings.push({ level: 'warn', rule: 'Statement mode', message: 'Statement mode disallows multi-statement transactions. Use it only for autocommit workloads.' });
        if (o.prepared) findings.push({ level: 'warn', rule: 'Prepared statements', message: 'Protocol-level prepared statement support is on by default since PgBouncer 1.24 (max_prepared_statements defaults to 200). On 1.21 to 1.23, set max_prepared_statements to a non-zero value yourself in transaction mode. SQL-level PREPARE and DEALLOCATE do not work in transaction mode.' });
      }
      if (target > budget) findings.push({ level: 'error', rule: 'Server connections exceed the budget', message: 'PgBouncer would open ' + target + ' server connections but only ' + budget + ' slots are free.' });
      if (pairs > budget) findings.push({ level: 'error', rule: 'Too many pools', message: pairs + ' user and database pairs cannot each have a server connection within ' + budget + ' free slots.' });
      var perPair = Math.max(1, Math.floor(target / pairs));
      serverTotal = perPair * pairs;
      if (serverTotal > budget) serverTotal = budget;
      pgb = { poolMode: mode, maxClientConn: Math.ceil(clients * 1.2), defaultPoolSize: perPair, maxDbConnections: target, pairs: pairs };
      if (pairs > 1) findings.push({ level: 'info', rule: 'Pool size is per pair', message: 'default_pool_size applies to each user and database pair, so ' + pairs + ' pairs of ' + perPair + ' can open up to ' + (perPair * pairs) + ' server connections. max_db_connections caps the total per database.' });
      stats.serverTotal = serverTotal;
    }

    /* HikariCP settings */
    var maxLife = 1800000, keep = 120000;
    if (life > 0) {
      maxLife = Math.max(30000, Math.round(life * 1000) - 30000);
      if (life * 1000 - 30000 < 30000) findings.push({ level: 'error', rule: 'Connection limit too short', message: 'HikariCP does not allow a maxLifetime below 30000 ms, so connections can outlive your ' + fmtNum(life) + ' second infrastructure limit.' });
    }
    if (keep >= maxLife) keep = Math.floor(maxLife / 2);
    var keepOk = keep >= 30000;
    var hikari = { maximumPoolSize: appPool, connectionTimeout: connTimeout, maxLifetime: maxLife, keepaliveTime: keepOk ? keep : null };
    if (!keepOk) findings.push({ level: 'warn', rule: 'No keepalive', message: 'maxLifetime of ' + maxLife + ' ms leaves no room for a keepalive of at least 30000 ms, so keepaliveTime is left unset.' });
    if (appPool === 1) findings.push({ level: 'info', rule: 'Single connection', message: 'A pool of one serialises every request. Check the load figures before using this.' });

    var spring = [
      'spring.datasource.hikari.maximum-pool-size=' + hikari.maximumPoolSize,
      '# minimum-idle is left unset so HikariCP keeps a fixed-size pool, which it recommends',
      'spring.datasource.hikari.connection-timeout=' + hikari.connectionTimeout,
      'spring.datasource.hikari.max-lifetime=' + hikari.maxLifetime
    ];
    var plain = [
      'maximumPoolSize=' + hikari.maximumPoolSize,
      '# minimumIdle is left unset so HikariCP keeps a fixed-size pool, which it recommends',
      'connectionTimeout=' + hikari.connectionTimeout,
      'maxLifetime=' + hikari.maxLifetime
    ];
    if (hikari.keepaliveTime) { spring.push('spring.datasource.hikari.keepalive-time=' + hikari.keepaliveTime); plain.push('keepaliveTime=' + hikari.keepaliveTime); }

    var ini = null;
    if (pgb) {
      ini = ['[pgbouncer]', 'pool_mode = ' + pgb.poolMode, 'max_client_conn = ' + pgb.maxClientConn,
        'default_pool_size = ' + pgb.defaultPoolSize, 'max_db_connections = ' + pgb.maxDbConnections,
        '; reserve_pool_size is 0 (off) by default. Add some if short bursts must not wait.'];
      if (o.prepared && pgb.poolMode === 'transaction') ini.push('max_prepared_statements = 200 ; the default since PgBouncer 1.24. Set it explicitly on 1.21 to 1.23, where it is 0 (off) by default');
      ini.push('; Each client and server connection uses a file descriptor, so check ulimit -n.');
    }
    var pgSide = ['# PostgreSQL side (values to check, not to copy)',
      'max_connections = ' + maxConn + '  # server connection slots; ' + reserved + ' are assumed used by other clients',
      '# slots left for this workload: ' + budget];
    return { errors: [], stats: stats, hikari: hikari, springProps: spring.join('\n'), hikariProps: plain.join('\n'), pgbouncerIni: ini ? ini.join('\n') : null, pgbouncer: pgb, postgres: pgSide.join('\n'), findings: findings };
  }

  /* =====================================================================
     2. PostgreSQL EXPLAIN (FORMAT JSON)
     Field names follow the plans produced by EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON).
     ===================================================================== */
  var MAX_NODES = 5000, MAX_DEPTH = 400;

  function extractPlanJson(text) {
    var t = String(text == null ? '' : text).replace(/^\uFEFF/, '').trim();
    if (!t) return { error: 'Paste a plan first.' };
    var tryParse = function (s) { try { return { v: JSON.parse(s) }; } catch (e) { return null; } };
    var r = tryParse(t);
    if (r) return r;
    // psql aligned output: header, dashes, trailing + and the (n rows) footer
    var cleaned = t.split(/\r\n|\r|\n/)
      .filter(function (l) { return !/^\s*QUERY PLAN\s*$/i.test(l) && !/^[\s\-+]*$/.test(l) && !/^\(\d+ rows?\)\s*$/.test(l.trim()); })
      .map(function (l) { return l.replace(/\s*\+\s*$/, ''); }).join('\n');
    r = tryParse(cleaned.trim());
    if (r) return r;
    var a = cleaned.search(/[[{]/), b = Math.max(cleaned.lastIndexOf(']'), cleaned.lastIndexOf('}'));
    if (a >= 0 && b > a) { r = tryParse(cleaned.slice(a, b + 1)); if (r) return r; }
    if (/\(cost=\d|\bcost=\d+\.\d+\.\.\d/.test(t)) return { error: 'This looks like a text plan. Run EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) so the plan can be read.' };
    return { error: 'This is not valid JSON. Paste the output of EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON), including the outer brackets.' };
  }

  function planNumber(v) { return typeof v === 'number' && Number.isFinite(v) ? v : null; }

  function analysePlan(text) {
    var ex = extractPlanJson(text);
    if (ex.error) return { error: ex.error };
    var top = ex.v;
    for (var guard = 0; guard < 4; guard++) {
      if (Array.isArray(top)) top = top[0];
      else if (top && typeof top === 'object' && top['QUERY PLAN'] != null && !top.Plan) top = top['QUERY PLAN'];
      else break;
    }
    if (top && typeof top === 'object' && !top.Plan && top['Node Type']) top = { Plan: top };
    if (!top || typeof top !== 'object' || !top.Plan || typeof top.Plan !== 'object' || !top.Plan['Node Type']) return { error: 'No plan found. The JSON needs a "Plan" object with a "Node Type".' };

    var nodes = [], tooDeep = false, tooMany = false;
    var analyzed = top.Plan['Actual Total Time'] !== undefined;
    function build(p, depth, parent, scale) {
      if (depth > MAX_DEPTH) { tooDeep = true; return null; }
      if (nodes.length >= MAX_NODES) { tooMany = true; return null; }
      var n = {
        id: nodes.length, depth: depth, parent: parent, raw: p, type: String(p['Node Type'] || '?'), children: [],
        relation: p['Relation Name'] || null, alias: p.Alias || null, index: p['Index Name'] || null,
        subplan: p['Subplan Name'] || null, cte: p['CTE Name'] || null, rel: p['Parent Relationship'] || null,
        estRows: planNumber(p['Plan Rows']), actRows: planNumber(p['Actual Rows']), loops: planNumber(p['Actual Loops']),
        perLoopMs: planNumber(p['Actual Total Time']), startMs: planNumber(p['Actual Startup Time']),
        hit: planNumber(p['Shared Hit Blocks']), read: planNumber(p['Shared Read Blocks']),
        tempR: planNumber(p['Temp Read Blocks']), tempW: planNumber(p['Temp Written Blocks']), flags: []
      };
      nodes.push(n);
      var kids = Array.isArray(p.Plans) ? p.Plans : [];
      var childScale = scale;
      if ((n.type === 'Gather' || n.type === 'Gather Merge') && planNumber(p['Workers Launched']) != null) childScale = scale / (p['Workers Launched'] + 1);
      for (var i = 0; i < kids.length; i++) {
        if (!kids[i] || typeof kids[i] !== 'object') continue;
        var c = build(kids[i], depth + 1, n, childScale);
        if (c) n.children.push(c);
      }
      n.scale = scale;
      return n;
    }
    var root = build(top.Plan, 0, null, 1);
    if (tooDeep) return { error: 'The plan is nested more than ' + MAX_DEPTH + ' levels deep, which is more than this tool reads.' };
    if (tooMany) return { error: 'The plan has more than ' + MAX_NODES + ' nodes, which is more than this tool reads.' };

    var execMs = planNumber(top['Execution Time']);
    var planMs = planNumber(top['Planning Time']);
    nodes.forEach(function (n) {
      n.executed = !analyzed || (n.loops == null ? true : n.loops > 0);
      n.totalMs = analyzed && n.perLoopMs != null ? n.perLoopMs * (n.loops == null ? 1 : n.loops) * n.scale : null;
    });
    nodes.forEach(function (n) {
      if (n.totalMs == null) { n.selfMs = null; return; }
      var kid = 0;
      n.children.forEach(function (c) { kid += c.totalMs || 0; });
      n.selfMs = Math.max(0, n.totalMs - kid);
    });
    var base = execMs != null ? execMs : (root.totalMs || 0);
    nodes.forEach(function (n) { n.selfPct = n.selfMs != null && base > 0 ? 100 * n.selfMs / base : null; });

    var findings = [];
    function label(n) {
      var s = n.type;
      if (n.relation) s += ' on ' + n.relation + (n.alias && n.alias !== n.relation ? ' ' + n.alias : '');
      if (n.index) s += ' using ' + n.index;
      if (n.cte) s += ' (CTE ' + n.cte + ')';
      return s;
    }
    function add(n, level, rule, message) { findings.push({ level: level, rule: rule, node: n ? n.id : null, nodeLabel: n ? label(n) : null, message: message }); if (n) n.flags.push(findings.length - 1); }
    nodes.forEach(function (n) { n.label = label(n); });

    if (!analyzed) add(null, 'info', 'Plan only', 'This plan has no actual times or row counts, so the estimates cannot be checked against reality. Run EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) on a safe copy of the query.');
    else if (!nodes.some(function (n) { return n.hit != null || n.read != null; })) add(null, 'info', 'No buffer counts', 'The plan has no buffer counts. Add BUFFERS to see how much was read from cache and from disk.');

    nodes.forEach(function (n) {
      var p = n.raw;
      if (analyzed && n.executed) {
        // row estimate against reality (both are per loop)
        if (n.estRows != null && n.actRows != null) {
          var hi = Math.max(n.estRows, n.actRows), lo = Math.max(1, Math.min(n.estRows, n.actRows));
          var factor = hi / lo;
          n.errFactor = (n.estRows >= n.actRows ? 1 : -1) * factor;
          if (hi >= 100 && factor >= 10) add(n, factor >= 1000 ? 'error' : 'warn', 'Row estimate is off', 'The planner expected ' + fmtNum(n.estRows) + ' rows per loop and found ' + fmtNum(n.actRows) + ' (' + (n.estRows >= n.actRows ? 'over' : 'under') + 'estimated ' + fmtNum(factor) + ' times). Bad estimates lead to the wrong join order and join type. Run ANALYZE, check statistics targets, and consider extended statistics for correlated columns.');
        }
        var loops = n.loops == null ? 1 : n.loops;
        var removed = planNumber(p['Rows Removed by Filter']);
        if (/Seq Scan/.test(n.type) && removed != null && n.actRows != null) {
          var rem = removed * loops, kept = n.actRows * loops;
          if (rem >= 10000 && rem / (rem + kept) >= 0.9) add(n, 'warn', 'Scan discards most rows', 'The scan read about ' + fmtNum(rem + kept) + ' rows and the filter kept ' + fmtNum(kept) + '. An index on the filtered columns may help: ' + String(p.Filter || '').slice(0, 160));
        }
        if (/Seq Scan/.test(n.type) && loops >= 100 && n.selfPct != null && n.selfPct >= 10) add(n, 'warn', 'Sequential scan repeated', 'This scan ran ' + fmtNum(loops) + ' times and takes ' + fmtNum(n.selfPct) + '% of the run time. It is probably the inner side of a nested loop without a usable index.');
        if (p['Sort Space Type'] === 'Disk' || /external/i.test(String(p['Sort Method'] || ''))) add(n, 'warn', 'Sort spilled to disk', 'Sort method "' + (p['Sort Method'] || 'external') + '" used about ' + fmtNum(p['Sort Space Used']) + ' kB on disk. Raise work_mem for this query or reduce the rows sorted.');
        var batches = planNumber(p['Hash Batches']);
        if (batches != null && batches > 1) add(n, 'warn', 'Hash spilled to disk', 'The hash used ' + fmtNum(batches) + ' batches (peak memory ' + fmtNum(p['Peak Memory Usage']) + ' kB). More than one batch means the hash table did not fit in work_mem.');
        var ownTemp = (n.tempW || 0) + (n.tempR || 0);
        n.children.forEach(function (c) { ownTemp -= (c.tempW || 0) + (c.tempR || 0); });
        var already = n.flags.some(function (i) { return /disk/.test(findings[i].rule); });
        if (ownTemp > 0 && !already) add(n, 'warn', 'Temporary files', 'This node read or wrote ' + fmtNum(ownTemp) + ' temporary blocks (8 kB each by default). Work that exceeds work_mem goes to disk.');
        if (n.type === 'Index Only Scan' && planNumber(p['Heap Fetches']) != null && n.actRows != null) {
          var rowsOut = n.actRows * loops;
          if (p['Heap Fetches'] >= 100 && p['Heap Fetches'] >= 0.5 * rowsOut) add(n, 'warn', 'Index-only scan visits the heap', 'It made ' + fmtNum(p['Heap Fetches']) + ' heap fetches for ' + fmtNum(rowsOut) + ' rows, so the visibility map is not helping and the scan reads the table as well as the index. VACUUM the table.');
        }
        var wp = planNumber(p['Workers Planned']), wl = planNumber(p['Workers Launched']);
        if (wp != null && wl != null && wl < wp) add(n, 'warn', 'Fewer workers than planned', 'Planned ' + wp + ' parallel workers and launched ' + wl + '. Check max_parallel_workers and how many parallel queries run at once.');
        if (loops >= 1000 && n.parent && n.selfPct != null && n.selfPct >= 20) add(n, 'warn', 'Executed many times', 'This node ran ' + fmtNum(loops) + ' times and accounts for ' + fmtNum(n.selfPct) + '% of the run time. A different join type or a better index on the join key may help.');
        var lossy = planNumber(p['Lossy Heap Blocks']);
        if (lossy != null && lossy > 0) add(n, 'info', 'Lossy bitmap', 'The bitmap went lossy for ' + fmtNum(lossy) + ' blocks, so rows are rechecked. More work_mem keeps it exact.');
      }
    });

    if (analyzed && root.hit != null && root.read != null && root.read >= 1000 && root.read > root.hit) add(root, 'info', 'Mostly disk reads', 'The query read ' + fmtNum(root.read) + ' blocks from outside shared buffers and ' + fmtNum(root.hit) + ' from them. Run it again to see warm-cache timing.');

    var jit = top.JIT && typeof top.JIT === 'object' ? top.JIT : null;
    var jitMs = jit && jit.Timing ? planNumber(jit.Timing.Total) : null;
    if (jitMs != null && execMs != null && jitMs >= 10 && jitMs >= 0.1 * execMs) add(null, 'warn', 'JIT compile time', 'JIT compilation took ' + fmtNum(jitMs) + ' ms of ' + fmtNum(execMs) + ' ms. For short queries consider raising jit_above_cost or turning jit off for this workload.');
    if (planMs != null && execMs != null && planMs >= 10 && planMs > execMs) add(null, 'info', 'Planning dominates', 'Planning took ' + fmtNum(planMs) + ' ms against ' + fmtNum(execMs) + ' ms of execution. Prepared statements or fewer joins can reduce it.');
    (Array.isArray(top.Triggers) ? top.Triggers : []).forEach(function (t) {
      var tm = planNumber(t && t.Time);
      if (tm != null && execMs != null && tm >= 5 && tm >= 0.1 * execMs) add(null, 'warn', 'Trigger time', 'Trigger ' + (t['Trigger Name'] || '?') + ' on ' + (t.Relation || '?') + ' took ' + fmtNum(tm) + ' ms over ' + fmtNum(t.Calls) + ' calls.');
    });
    var rank = { error: 0, warn: 1, info: 2 };
    var order = findings.map(function (f, i) { return i; }).sort(function (a, b) { return rank[findings[a].level] - rank[findings[b].level] || a - b; });
    var slowest = null;
    nodes.forEach(function (n) { if (n.selfMs != null && (!slowest || n.selfMs > slowest.selfMs)) slowest = n; });
    return { error: null, analyzed: analyzed, nodes: nodes, root: root, findings: findings, order: order, executionMs: execMs, planningMs: planMs, slowest: slowest, parallel: nodes.some(function (n) { return n.type === 'Gather' || n.type === 'Gather Merge'; }), jitMs: jitMs };
  }

  function planSummary(r) {
    var lines = [];
    if (r.executionMs != null) lines.push('Execution time: ' + fmtNum(r.executionMs) + ' ms');
    if (r.planningMs != null) lines.push('Planning time: ' + fmtNum(r.planningMs) + ' ms');
    lines.push('Nodes: ' + r.nodes.length);
    if (r.slowest) lines.push('Largest self time: ' + r.slowest.label + ' (' + fmtNum(r.slowest.selfMs) + ' ms, ' + fmtNum(r.slowest.selfPct) + '%)');
    lines.push('');
    r.order.forEach(function (i) { var f = r.findings[i]; lines.push('[' + f.level.toUpperCase() + '] ' + f.rule + (f.nodeLabel ? ' (' + f.nodeLabel + ')' : '') + ': ' + f.message); });
    if (!r.findings.length) lines.push('No findings.');
    return lines.join('\n');
  }

  /* =====================================================================
     3. Oracle to PostgreSQL scanner
     Types follow the Ora2Pg default DATA_TYPE list and PG_INTEGER_TYPE description; grammar and
     semantic differences follow the PostgreSQL wiki "Oracle to Postgres Conversion" page, the PostgreSQL
     manual and the Oracle SQL reference.
     ===================================================================== */
  var SRC_ORA2PG = 'Ora2Pg documentation', SRC_WIKI = 'PostgreSQL wiki: Oracle to Postgres Conversion', SRC_PG = 'PostgreSQL manual', SRC_ORA = 'Oracle SQL reference';
  var COL = function (name) { return new RegExp('(^[ \\t]*|[,(]\\s*)("?[A-Za-z_][\\w$#]*"?)(\\s+)(' + name + ')\\b(?![\\s]*\')', 'gim'); };

  function numberTo(m) {
    var p = m[1], s = m[2];
    if (p === undefined) return { to: 'numeric', note: 'NUMBER without precision becomes numeric. Ora2Pg can map it to bigint or another type with DEFAULT_NUMERIC when you know the values are whole numbers.' };
    var sc = s === undefined ? null : parseInt(s, 10);
    if (p === '*') return sc == null ? { to: 'numeric' } : sc === 0 ? { to: 'numeric(38)', note: 'NUMBER(*,0) can hold 38 digits. Ora2Pg documents numeric(38) as the default and bigint as an option when values fit.' } : { to: 'numeric(38,' + sc + ')' };
    var pr = parseInt(p, 10);
    if (sc == null || sc === 0) {
      if (pr <= 4) return { to: 'smallint', note: 'Chosen by precision: 4 digits fit smallint, 9 fit integer, 18 fit bigint.' };
      if (pr <= 9) return { to: 'integer', note: 'Chosen by precision: 4 digits fit smallint, 9 fit integer, 18 fit bigint.' };
      if (pr <= 18) return { to: 'bigint', note: 'Chosen by precision: 4 digits fit smallint, 9 fit integer, 18 fit bigint.' };
      return { to: 'numeric(' + pr + ')' };
    }
    if (sc < 0) return { to: 'numeric(' + pr + ',' + sc + ')', note: 'A negative scale needs PostgreSQL 15 or later. Check your target version.' };
    return { to: 'numeric(' + pr + ',' + sc + ')', note: 'numeric is exact, as NUMBER is. Ora2Pg can approximate NUMBER(p,s) with real or double precision, which is faster but not exact.' };
  }

  /* kind: auto (the converted text changes), review (needs a person), semantic (compiles but behaves differently) */
  var ORACLE_RULES = [
    { id: 'varchar2', kind: 'auto', re: /\bVARCHAR2(?![\w$#])\s*(?:\(\s*(\d+)\s*(BYTE|CHAR)?\s*\))?/gi, title: 'VARCHAR2', pg: 'varchar(n)', src: SRC_ORA2PG, to: function (m) { return { to: 'varchar' + (m[1] ? '(' + m[1] + ')' : ''), note: m[2] && /byte/i.test(m[2]) ? 'Oracle counted bytes here. PostgreSQL counts characters, so multibyte text fits differently.' : null }; } },
    { id: 'nvarchar2', kind: 'auto', re: /\bNVARCHAR2?(?![\w$#])\s*(?:\(\s*(\d+)\s*\))?/gi, title: 'NVARCHAR2', pg: 'varchar(n)', src: SRC_ORA2PG, to: function (m) { return { to: 'varchar' + (m[1] ? '(' + m[1] + ')' : '') }; } },
    { id: 'nchar', kind: 'auto', re: /\bNCHAR(?![\w$#])\s*(?:\(\s*(\d+)\s*\))?/gi, title: 'NCHAR', pg: 'char(n)', src: SRC_ORA2PG, to: function (m) { return { to: 'char' + (m[1] ? '(' + m[1] + ')' : '') }; } },
    { id: 'char-unit', kind: 'auto', re: /\bCHAR\s*\(\s*(\d+)\s*(?:BYTE|CHAR)\s*\)/gi, title: 'CHAR with a length unit', pg: 'char(n)', src: SRC_ORA2PG, to: function (m) { return { to: 'char(' + m[1] + ')', note: 'PostgreSQL lengths are always in characters.' }; } },
    { id: 'number', kind: 'auto', re: /\bNUMBER(?![\w$#])\s*(?:\(\s*(\*|\d+)\s*(?:,\s*(-?\d+)\s*)?\))?/gi, title: 'NUMBER', pg: 'smallint, integer, bigint or numeric', src: SRC_ORA2PG, to: numberTo },
    { id: 'float', kind: 'auto', re: /\bFLOAT(?![\w$#])\s*(?:\(\s*\d+\s*\))?/gi, title: 'FLOAT', pg: 'double precision', src: SRC_ORA2PG, to: function () { return { to: 'double precision', note: 'Oracle FLOAT(p) counts binary digits. Check the precision you need.' }; } },
    { id: 'binary-float', kind: 'auto', re: /\bBINARY_FLOAT\b/gi, title: 'BINARY_FLOAT', pg: 'real', src: SRC_WIKI, to: function () { return { to: 'real', note: 'The wiki maps it to real. Ora2Pg maps it to double precision by default.' }; } },
    { id: 'binary-double', kind: 'auto', re: /\bBINARY_DOUBLE\b/gi, title: 'BINARY_DOUBLE', pg: 'double precision', src: SRC_WIKI, to: function () { return { to: 'double precision' }; } },
    { id: 'date-col', kind: 'auto', re: COL('DATE'), title: 'DATE column', pg: 'timestamp(0)', src: SRC_ORA2PG, to: function (m) { return { to: m[1] + m[2] + m[3] + 'timestamp(0)', whole: true, note: 'An Oracle DATE holds a time of day to the second. PostgreSQL date does not, so timestamp(0) is the faithful type. Use date only when the time is never used.' }; } },
    { id: 'long-col', kind: 'auto', re: COL('LONG'), title: 'LONG column', pg: 'text', src: SRC_ORA2PG, to: function (m) { return { to: m[1] + m[2] + m[3] + 'text', whole: true }; } },
    { id: 'clob', kind: 'auto', re: /\bN?CLOB\b/gi, title: 'CLOB and NCLOB', pg: 'text', src: SRC_ORA2PG, to: function () { return { to: 'text' }; } },
    { id: 'blob', kind: 'auto', re: /\bBLOB\b/gi, title: 'BLOB', pg: 'bytea', src: SRC_ORA2PG, to: function () { return { to: 'bytea', note: 'Very large objects may suit the large object facility better.' }; } },
    { id: 'raw-guid', kind: 'auto', re: /\bRAW\s*\(\s*(?:16|32)\s*\)(?=\s*DEFAULT\s+SYS_GUID\s*\(\s*\))/gi, title: 'RAW(16) with a SYS_GUID() default', pg: 'uuid', src: SRC_ORA2PG, to: function () { return { to: 'uuid', note: 'Ora2Pg also treats a RAW column with a SYS_GUID() default as a uuid.' }; } },
    { id: 'raw', kind: 'auto', re: /\bRAW(?![\w$#])\s*(?:\(\s*\d+\s*\))?/gi, title: 'RAW', pg: 'bytea', src: SRC_ORA2PG, to: function () { return { to: 'bytea', note: 'Ora2Pg maps RAW(16) and RAW(32) to uuid when they hold GUIDs. Use uuid only if that is what the column stores.' }; } },
    { id: 'xmltype', kind: 'auto', re: /\bXMLTYPE\b/gi, title: 'XMLTYPE', pg: 'xml', src: SRC_ORA2PG, to: function () { return { to: 'xml' }; } },
    { id: 'ts-ltz', kind: 'auto', re: /\bTIMESTAMP\s*(?:\(\s*(\d)\s*\))?\s+WITH\s+LOCAL\s+TIME\s+ZONE\b/gi, title: 'TIMESTAMP WITH LOCAL TIME ZONE', pg: 'timestamptz', src: SRC_ORA2PG, to: function (m) { return { to: 'timestamptz' + (m[1] ? '(' + Math.min(6, +m[1]) + ')' : ''), note: m[1] && +m[1] > 6 ? 'PostgreSQL keeps at most 6 fractional digits, so nanoseconds are lost.' : null }; } },
    { id: 'ts-tz', kind: 'auto', re: /\bTIMESTAMP\s*(?:\(\s*(\d)\s*\))?\s+WITH\s+TIME\s+ZONE\b/gi, title: 'TIMESTAMP WITH TIME ZONE', pg: 'timestamptz', src: SRC_ORA2PG, to: function (m) { return { to: 'timestamptz' + (m[1] ? '(' + Math.min(6, +m[1]) + ')' : ''), note: 'PostgreSQL stores the instant and does not keep the original offset or region name.' }; } },
    { id: 'ts-prec', kind: 'auto', re: /\bTIMESTAMP\s*\(\s*([789])\s*\)(?!\s*WITH)/gi, title: 'TIMESTAMP above 6 digits', pg: 'timestamp(6)', src: SRC_PG, to: function () { return { to: 'timestamp(6)', note: 'PostgreSQL supports at most 6 fractional digits, so nanoseconds are lost.' }; } },
    { id: 'interval', kind: 'auto', re: /\bINTERVAL\s+(?:YEAR\s*(?:\(\s*\d\s*\))?\s+TO\s+MONTH|DAY\s*(?:\(\s*\d\s*\))?\s+TO\s+SECOND\s*(?:\(\s*\d\s*\))?)/gi, title: 'INTERVAL types', pg: 'interval', src: SRC_ORA2PG, to: function () { return { to: 'interval' }; } },
    { id: 'nvl', kind: 'auto', re: /\bNVL\s*\(/gi, title: 'NVL', pg: 'COALESCE', src: SRC_WIKI, to: function () { return { to: 'COALESCE(', note: 'Result types are resolved differently when the two arguments differ in type. Test numeric and string mixes.' }; } },
    { id: 'dual', kind: 'auto', re: /\s+FROM\s+DUAL\b/gi, title: 'FROM DUAL', pg: '(remove)', src: SRC_WIKI, to: function () { return { to: '' }; } },
    { id: 'seq', kind: 'auto', re: /\b([A-Za-z_][\w$#]*(?:\.[A-Za-z_][\w$#]*)?)\.(NEXTVAL|CURRVAL)\b/gi, title: 'sequence.NEXTVAL and CURRVAL', pg: "nextval('seq') and currval('seq')", src: SRC_WIKI, to: function (m) { return { to: (/^n/i.test(m[2]) ? 'nextval' : 'currval') + "('" + m[1] + "')", note: /^c/i.test(m[2]) ? 'currval only works after nextval in the same session.' : null }; } },
    { id: 'sysguid', kind: 'auto', re: /\bSYS_GUID\s*\(\s*\)/gi, title: 'SYS_GUID()', pg: 'gen_random_uuid()', src: SRC_ORA2PG, to: function () { return { to: 'gen_random_uuid()', note: 'Returns a uuid, not RAW(16). Make sure the column type matches. On PostgreSQL 18 and later, uuidv7() gives time-ordered UUIDs, which avoid the random inserts that gen_random_uuid() causes in a B-tree primary key index.' }; } },
    { id: 'minus', kind: 'auto', re: /\bMINUS\b/gi, title: 'MINUS', pg: 'EXCEPT', src: SRC_PG, to: function () { return { to: 'EXCEPT' }; } },

    { id: 'integer-type', kind: 'semantic', re: COL('(?:INTEGER|INT|SMALLINT)'), title: 'INTEGER, INT and SMALLINT columns', pg: 'check the range', src: SRC_ORA, note: 'In Oracle these are aliases for NUMBER(38), so they hold far larger values than the 32-bit and 16-bit PostgreSQL types. Check the real range before mapping.' },
    { id: 'rowid-type', kind: 'review', re: /\bU?ROWID\b/gi, title: 'ROWID', pg: 'a real key, or ctid for ad hoc use', src: SRC_WIKI, note: 'ctid is the physical location and changes when a row is updated or the table is rewritten, so it is not a stable key.' },
    { id: 'bfile', kind: 'review', re: /\bBFILE\b/gi, title: 'BFILE', pg: 'text path or bytea', src: SRC_ORA2PG, note: 'There is no direct equivalent. Store the path as text or load the content into bytea.' },
    { id: 'cast-date', kind: 'review', re: /\bAS\s+DATE\b/gi, title: 'CAST(... AS DATE)', pg: 'timestamp(0) or date', src: SRC_ORA2PG, note: 'Decide whether the time of day matters. An Oracle DATE keeps it, a PostgreSQL date does not.' },
    { id: 'decode', kind: 'review', re: /\bDECODE\s*\(/gi, title: 'DECODE', pg: 'CASE WHEN ... THEN ... ELSE ... END', src: SRC_WIKI, note: 'DECODE treats two NULLs as equal and CASE x WHEN NULL does not. Use IS NOT DISTINCT FROM or an explicit IS NULL branch when NULL is a search value.' },
    { id: 'nvl2', kind: 'review', re: /\bNVL2\s*\(/gi, title: 'NVL2', pg: 'CASE WHEN a IS NOT NULL THEN b ELSE c END', src: SRC_PG, note: 'Rewrite by hand: NVL2(a, b, c) returns b when a is not null, otherwise c.' },
    { id: 'rownum', kind: 'review', re: /\bROWNUM\b/gi, title: 'ROWNUM', pg: 'LIMIT, or row_number() OVER (ORDER BY ...)', src: SRC_WIKI, note: 'ROWNUM is assigned before ORDER BY, so ROWNUM <= n with ORDER BY is not the same as LIMIT n after sorting.' },
    { id: 'connect-by', kind: 'review', re: /\b(?:CONNECT\s+BY|START\s+WITH|ORDER\s+SIBLINGS\s+BY|SYS_CONNECT_BY_PATH|CONNECT_BY_ROOT)\b|\bPRIOR\b/gi, title: 'Hierarchical queries (CONNECT BY)', pg: 'WITH RECURSIVE', src: SRC_WIKI, note: 'Rewrite as a recursive common table expression. Use generate_series when CONNECT BY is only a row generator.' },
    { id: 'outer-plus', kind: 'review', re: /\(\s*\+\s*\)/g, title: '(+) outer join', pg: 'LEFT JOIN or RIGHT JOIN', src: SRC_WIKI, note: 'Move the join condition into an ANSI join. Conditions on the optional side belong in the ON clause.' },
    { id: 'sysdate', kind: 'review', re: /\bSYSDATE\b/gi, title: 'SYSDATE', pg: 'LOCALTIMESTAMP(0) or clock_timestamp()', src: SRC_WIKI, note: 'SYSDATE is the server clock without a time zone. LOCALTIMESTAMP is the transaction start in the session time zone, while clock_timestamp() changes during a transaction. Pick one deliberately.' },
    { id: 'systimestamp', kind: 'review', re: /\bSYSTIMESTAMP\b/gi, title: 'SYSTIMESTAMP', pg: 'clock_timestamp() or now()', src: SRC_PG, note: 'now() is fixed at the start of the transaction and clock_timestamp() is the actual time of the call.' },
    { id: 'trunc', kind: 'review', re: /\bTRUNC\s*\(/gi, title: 'TRUNC', pg: "date_trunc('day', x) for dates, trunc(x) for numbers", src: SRC_PG, note: 'TRUNC on a date becomes date_trunc. TRUNC on a number is the same.' },
    { id: 'add-months', kind: 'semantic', re: /\bADD_MONTHS\s*\(/gi, title: 'ADD_MONTHS', pg: "d + n * interval '1 month'", src: SRC_ORA, note: 'Oracle returns the last day of the result month when the input is the last day of its month. Adding an interval in PostgreSQL does not do that for every case, so 30 April plus one month is 30 May, not 31 May.' },
    { id: 'months-between', kind: 'review', re: /\bMONTHS_BETWEEN\s*\(/gi, title: 'MONTHS_BETWEEN', pg: 'age() with extract', src: SRC_PG, note: 'There is no direct equivalent that returns a fractional month count. Write a function and test month ends.' },
    { id: 'last-day', kind: 'review', re: /\bLAST_DAY\s*\(/gi, title: 'LAST_DAY', pg: "(date_trunc('month', d) + interval '1 month - 1 day')::date", src: SRC_PG },
    { id: 'to-date', kind: 'review', re: /\bTO_DATE\s*\(/gi, title: 'TO_DATE', pg: 'to_timestamp(...) or to_date(...)', src: SRC_PG, note: 'to_date returns a date without time. Use to_timestamp when the format has a time part, and test the format model because a few elements differ.' },
    { id: 'instr', kind: 'review', re: /\bINSTR\s*\(/gi, title: 'INSTR', pg: 'strpos(s, sub) or position(sub IN s)', src: SRC_PG, note: 'INSTR with a start position or an occurrence number has no direct equivalent.' },
    { id: 'listagg', kind: 'review', re: /\bLISTAGG\s*\(/gi, title: 'LISTAGG', pg: 'string_agg(expr, delimiter ORDER BY ...)', src: SRC_PG, note: 'The WITHIN GROUP (ORDER BY ...) moves inside the call. ON OVERFLOW has no equivalent.' },
    { id: 'regexp-like', kind: 'review', re: /\bREGEXP_(?:LIKE|SUBSTR|INSTR|COUNT)\s*\(/gi, title: 'REGEXP_LIKE, REGEXP_SUBSTR and friends', pg: 'the ~ operator, substring(), regexp_match()', src: SRC_PG, note: 'Pattern syntax is close but not identical. Test each pattern.' },
    { id: 'regexp-replace', kind: 'semantic', re: /\bREGEXP_REPLACE\s*\(/gi, title: 'REGEXP_REPLACE', pg: "regexp_replace(..., 'g')", src: SRC_PG, note: 'Oracle replaces every match by default. PostgreSQL replaces only the first unless the g flag is given.' },
    { id: 'greatest-least', kind: 'semantic', re: /\b(?:GREATEST|LEAST)\s*\(/gi, title: 'GREATEST and LEAST', pg: 'same names, different NULL handling', src: SRC_PG, note: 'PostgreSQL ignores NULL arguments and returns NULL only when all are NULL. Oracle returns NULL if any argument is NULL.' },
    { id: 'substr-zero', kind: 'semantic', re: /\bSUBSTR\s*\(\s*[^,()]*(?:\([^()]*\))?[^,()]*,\s*(?:0|-\d+)\s*[,)]/gi, title: 'SUBSTR with a zero or negative start', pg: 'substr() behaves differently', src: SRC_ORA, note: 'Oracle treats a start of 0 as 1 and counts back from the end for a negative start. PostgreSQL treats the start as a position and returns fewer characters, so rewrite these.' },
    { id: 'empty-string', kind: 'semantic', re: /''/g, title: "Empty string literal ''", pg: 'NULL and empty string differ', src: SRC_WIKI, note: "Oracle treats '' as NULL. PostgreSQL keeps them apart, so comparisons, concatenation and unique constraints can behave differently. Review each use." },
    { id: 'quoted-upper', kind: 'semantic', quoted: true, re: /"[A-Z][A-Z0-9_$#]*"/g, title: 'Quoted upper-case identifiers', pg: 'fold to lower case or keep the quotes everywhere', src: SRC_PG, note: 'PostgreSQL folds unquoted names to lower case, so "ORDERS" and orders are different tables. Decide on one convention.' },
    { id: 'dbms', kind: 'review', re: /\b(?:DBMS|UTL)_[A-Z0-9_]+\b/gi, title: 'DBMS_ and UTL_ packages', pg: 'RAISE NOTICE, extensions or application code', src: SRC_WIKI, note: 'Oracle supplied packages have no direct equivalents. DBMS_OUTPUT.PUT_LINE usually becomes RAISE NOTICE.' },
    { id: 'plsql-package', kind: 'review', re: /\bCREATE\s+(?:OR\s+REPLACE\s+)?PACKAGE(?:\s+BODY)?\b/gi, title: 'PL/SQL packages', pg: 'schema with functions', src: SRC_WIKI, note: 'PostgreSQL has no packages. Use a schema per package and keep package state in tables or session settings.' },
    { id: 'execute-immediate', kind: 'review', re: /\bEXECUTE\s+IMMEDIATE\b/gi, title: 'EXECUTE IMMEDIATE', pg: 'EXECUTE in PL/pgSQL', src: SRC_PG, note: 'Use format() with %I and %L, or USING, to avoid injection.' },
    { id: 'bulk', kind: 'review', re: /\bBULK\s+COLLECT\b|\bFORALL\b/gi, title: 'BULK COLLECT and FORALL', pg: 'set-based SQL or arrays', src: SRC_PG, note: 'Prefer a single set-based statement. Loop with arrays only when needed.' },
    { id: 'autonomous', kind: 'review', re: /\bPRAGMA\s+AUTONOMOUS_TRANSACTION\b/gi, title: 'Autonomous transactions', pg: 'dblink, an extension, or application code', src: SRC_PG, note: 'PostgreSQL has no autonomous transactions in core.' },
    { id: 'no-data-found', kind: 'review', re: /\b(?:NO_DATA_FOUND|TOO_MANY_ROWS)\b/gi, title: 'NO_DATA_FOUND and TOO_MANY_ROWS', pg: 'SELECT ... INTO STRICT', src: SRC_WIKI, note: 'In PL/pgSQL these exceptions are raised only when the INTO clause has the STRICT keyword.' },
    { id: 'synonym', kind: 'review', re: /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:PUBLIC\s+)?SYNONYM\b/gi, title: 'Synonyms', pg: 'views or search_path', src: SRC_PG },
    { id: 'storage', kind: 'review', re: /\bSTORAGE\s*\(|\b(?:PCTFREE|PCTUSED|INITRANS|NOLOGGING|LOGGING|NOCOMPRESS|COMPRESS|TABLESPACE|SEGMENT\s+CREATION|ENABLE\s+ROW\s+MOVEMENT)\b/gi, title: 'Physical storage clauses', pg: '(remove, or use tablespaces and storage parameters)', src: SRC_ORA2PG, note: 'These clauses do not exist in the same form. Remove them and use fillfactor or tablespaces where they mattered.' },
    { id: 'bitmap-index', kind: 'review', re: /\bCREATE\s+BITMAP\s+INDEX\b/gi, title: 'Bitmap indexes', pg: 'B-tree, GIN or BRIN', src: SRC_PG, note: 'PostgreSQL has no persistent bitmap index type. It builds bitmaps at query time from other indexes.' },
    { id: 'partition', kind: 'review', re: /\bPARTITION\s+BY\b/gi, title: 'Partitioning clauses', pg: 'declarative partitioning', src: SRC_PG, note: 'Create the parent with PARTITION BY and each partition with PARTITION OF as separate statements.' },
    { id: 'merge', kind: 'review', re: /\bMERGE\s+INTO\b/gi, title: 'MERGE', pg: 'MERGE on PostgreSQL 15+, or INSERT ... ON CONFLICT', src: SRC_PG, note: 'MERGE was added in PostgreSQL 15. Check its restrictions against your statements.' }
  ];

  function maskSql(src) {
    var out = [], i = 0, n = src.length, hints = [];
    var blank = function (s) { return s.replace(/[^\n]/g, ' '); };
    var CLOSE = { '[': ']', '(': ')', '{': '}', '<': '>' };
    while (i < n) {
      var c = src[i], d = src[i + 1], j;
      if (c === '-' && d === '-') { j = src.indexOf('\n', i); if (j < 0) j = n; out.push(blank(src.slice(i, j))); i = j; continue; }
      if (c === '/' && d === '*') { j = src.indexOf('*/', i + 2); var end = j < 0 ? n : j + 2; if (src[i + 2] === '+') hints.push(i); out.push(blank(src.slice(i, end))); i = end; continue; }
      if ((c === 'q' || c === 'Q') && d === "'" && i + 2 < n && !/[\w$#]/.test(i > 0 ? src[i - 1] : ' ')) {
        var open = src[i + 2], close = CLOSE[open] || open, k = src.indexOf(close + "'", i + 3);
        if (k >= 0 && !/\s/.test(open)) { out.push(src.slice(i, i + 3).replace(/./g, ' ')); out.push(blank(src.slice(i + 3, k)) + '  '); i = k + 2; continue; }
      }
      if (c === '"') { j = src.indexOf('"', i + 1); if (j < 0) j = n - 1; out.push(src.slice(i, j + 1)); i = j + 1; continue; }
      if (c === "'") {
        j = i + 1;
        while (j < n) { if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue; } break; } j++; }
        out.push("'" + blank(src.slice(i + 1, Math.min(j, n))) + (j < n ? "'" : '')); i = j + 1; continue;
      }
      out.push(c); i++;
    }
    return { masked: out.join(''), hints: hints };
  }

  var MAX_SQL = 1500000;
  function analyseOracle(text) {
    var src = String(text == null ? '' : text);
    if (!src.trim()) return { error: 'Paste some Oracle SQL first.' };
    if (src.length > MAX_SQL) return { error: 'The input is larger than ' + Math.round(MAX_SQL / 1000) + ' kB. Paste a smaller script.' };
    var mk = maskSql(src), masked = mk.masked;
    var starts = [0];
    for (var i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1);
    var lineOf = function (idx) { var lo = 0, hi = starts.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (starts[mid] <= idx) lo = mid; else hi = mid - 1; } return lo + 1; };
    var groups = {}, edits = [];
    function hit(rule, idx, snippet, to, note) {
      var g = groups[rule.id] || (groups[rule.id] = { id: rule.id, kind: rule.kind, title: rule.title, pg: rule.pg, src: rule.src, note: rule.note || null, count: 0, hits: [] });
      g.count++;
      if (note && !g.note) g.note = note;
      if (g.hits.length < 50) g.hits.push({ line: lineOf(idx), text: snippet.replace(/\s+/g, ' ').slice(0, 90), to: to == null ? null : String(to).replace(/\s+/g, ' ') });
    }
    var plain = masked.replace(/"[^"\n]*"/g, function (q) { return '"' + new Array(q.length - 1).join('x') + '"'; });
    ORACLE_RULES.forEach(function (rule, ruleIndex) {
      rule.re.lastIndex = 0;
      var m, subject = rule.quoted ? masked : plain;
      while ((m = rule.re.exec(subject)) !== null) {
        if (m[0] === '') { rule.re.lastIndex++; continue; }
        if (rule.kind === 'auto') {
          var r = rule.to(m);
          edits.push({ start: m.index, end: m.index + m[0].length, rep: r.to, rule: rule, note: r.note || null, ord: ruleIndex });
        } else hit(rule, m.index, src.slice(m.index, m.index + m[0].length));
      }
    });
    mk.hints.forEach(function (idx) {
      var g = groups.hint || (groups.hint = { id: 'hint', kind: 'review', title: 'Optimizer hints', pg: '(remove, or use pg_hint_plan or, on PostgreSQL 19, pg_plan_advice)', src: SRC_PG, note: 'PostgreSQL ignores a comment that starts with /*+ and has no hints in core. The pg_hint_plan extension adds them. PostgreSQL 19 also adds the pg_plan_advice extension (a plan-advice mini-language) and the companion pg_stash_advice, which applies stored advice by query identifier.', count: 0, hits: [] });
      g.count++; if (g.hits.length < 50) g.hits.push({ line: lineOf(idx), text: src.slice(idx, idx + 60).replace(/\s+/g, ' '), to: null });
    });
    edits.sort(function (a, b) { return a.start - b.start || (b.end - b.start) - (a.end - a.start) || a.ord - b.ord; });
    var kept = [], lastEnd = -1;
    edits.forEach(function (e) { if (e.start >= lastEnd) { kept.push(e); lastEnd = e.end; } });
    var out = [], pos = 0;
    kept.forEach(function (e) {
      out.push(src.slice(pos, e.start)); out.push(e.rep); pos = e.end;
      var shownFrom = src.slice(e.start, e.end), shownTo = e.rep;
      if (e.rule.id === 'dual') { shownFrom = 'FROM DUAL'; shownTo = '(removed)'; }
      hit(e.rule, e.start, shownFrom, shownTo, e.note);
    });
    out.push(src.slice(pos));
    // dropping FROM DUAL can leave a statement that ends "SELECT x ;" with trailing spaces, which is harmless
    var list = Object.keys(groups).map(function (k) { return groups[k]; });
    var rank = { semantic: 0, review: 1, auto: 2 };
    list.sort(function (a, b) { return rank[a.kind] - rank[b.kind] || b.count - a.count; });
    var tally = function (k) { return list.filter(function (g) { return g.kind === k; }).reduce(function (s, g) { return s + g.count; }, 0); };
    return { error: null, converted: out.join(''), groups: list, stats: { auto: tally('auto'), review: tally('review'), semantic: tally('semantic'), lines: starts.length } };
  }

  var TYPE_TABLE = [
    ['VARCHAR2(n), NVARCHAR2(n)', 'varchar(n)', 'PostgreSQL lengths count characters, so BYTE semantics change.', SRC_ORA2PG],
    ['CHAR(n), NCHAR(n)', 'char(n)', '', SRC_ORA2PG],
    ['NUMBER', 'numeric', 'Ora2Pg can pick bigint or another type with DEFAULT_NUMERIC.', SRC_ORA2PG],
    ['NUMBER(p), NUMBER(p,0)', 'smallint, integer, bigint or numeric(p)', 'By precision: up to 4, 9 and 18 digits.', SRC_ORA2PG],
    ['NUMBER(p,s)', 'numeric(p,s)', 'Exact, like NUMBER.', SRC_ORA2PG],
    ['FLOAT, BINARY_DOUBLE', 'double precision', '', SRC_ORA2PG],
    ['BINARY_FLOAT', 'real', 'Ora2Pg defaults to double precision.', SRC_WIKI],
    ['DATE', 'timestamp(0)', 'Oracle DATE has a time part.', SRC_ORA2PG],
    ['TIMESTAMP(n)', 'timestamp(n)', 'At most 6 fractional digits.', SRC_PG],
    ['TIMESTAMP WITH (LOCAL) TIME ZONE', 'timestamptz', 'The original offset is not kept.', SRC_ORA2PG],
    ['INTERVAL YEAR TO MONTH, DAY TO SECOND', 'interval', '', SRC_ORA2PG],
    ['CLOB, NCLOB, LONG', 'text', '', SRC_ORA2PG],
    ['BLOB, RAW, LONG RAW', 'bytea', 'RAW(16) holding a GUID can be uuid.', SRC_ORA2PG],
    ['XMLTYPE', 'xml', '', SRC_ORA2PG],
    ['ROWID, UROWID', 'no stable equivalent', 'ctid is a physical location, not a key.', SRC_WIKI],
    ['INTEGER, INT, SMALLINT', 'check the range', 'Oracle aliases NUMBER(38).', SRC_ORA]
  ];

  var api = { sizePool: sizePool, analysePlan: analysePlan, extractPlanJson: extractPlanJson, planSummary: planSummary, analyseOracle: analyseOracle, ORACLE_RULES: ORACLE_RULES.map(function (r) { return { id: r.id, kind: r.kind, title: r.title, pg: r.pg, src: r.src }; }), TYPE_TABLE: TYPE_TABLE, fmtNum: fmtNum, maskSql: maskSql };
  root.KJDb = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
