---
layout: post
title: "WAF and traffic filter rules on AEM as a Cloud Service: a starter rule set tuned from real CDN logs"
seo_title: "AEM Cloud Service WAF and Traffic Filter Rules: A Starter Set"
description: "AEM as a Cloud Service traffic filter and WAF rules: Adobe's starter rules, per-POP rate limits, and tuning from CDN logs in log mode to avoid false positives."
ai_summary: "AEM as a Cloud Service has two kinds of CDN rules in cdn.yaml. Standard traffic filter rules (IP, hostname, path, user agent and rate limits) are available to Sites and Forms customers. WAF rules reference WAF flags such as SQLI, XSS and ATTACK and need an Extended Security licence (formerly WAF-DDoS Protection) that must also be switched on in Cloud Manager. Adobe's current starter set blocks the ATTACK-FROM-BAD-IP flag immediately, logs the broader ATTACK flag, and adds per-IP rate limits of 100 requests per second to origin and 500 per second overall in log mode. Rate limits are counted per CDN point of presence, with windows of 1, 10 or 60 seconds and penalties of 60 to 3600 seconds. Rules should start in log mode, be tuned from CDN logs (which lag by up to five minutes and show WAF matches only for misses and passes), get allow rules for false positives, and only then move to block. A blocked request returns HTTP 406 by default."
date: 2026-12-15 10:00:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-cloud-service-waf-traffic-filter-rules-starter-set.png
tags: [AEM as a Cloud Service, WAF, Traffic Filter Rules, CDN, Security, Rate Limiting, Cloud Manager]
---

When I review an AEM as a Cloud Service estate, the CDN security configuration is almost always in one of four states. There are no traffic filter rules at all. There is a starter set that somebody copied from a tutorial and nobody has looked at since. There are rules in block mode that were never tested against real traffic and occasionally block a customer. Or the organisation pays for a WAF licence and has never ticked the box that turns it on.

All four have the same cause: the rules were treated as a deployment task, not as something you tune. The CDN gives you everything you need to tune them. Every matched rule and every WAF flag is written into the CDN log, and the log is yours to download. The work is reading it.

This post covers what Adobe provides, the current recommended starter rules, how rate limits really behave, and a log-driven process for getting from log mode to block mode without blocking your own customers. It builds on my earlier posts about [cdn.yaml]({{ '/blog/2026/11/aem-cloud-service-cdn-yaml-headers-proxy-redirects/' | relative_url }}) and [AI crawlers and bot traffic]({{ '/blog/2026/11/ai-crawlers-bot-traffic-content-requests-caching-aem/' | relative_url }}), and it pairs with a tool, the [CDN log analyser]({{ '/tools/cdn-log-analyser/' | relative_url }}), that does the log reading for you in the browser.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Two kinds of rules.** Standard traffic filter rules (IP, hostname, path, user agent, rate limits) are available to Sites and Forms customers. WAF rules, which use WAF flags, need an **Extended Security** licence (formerly WAF-DDoS Protection).
- **Licensed is not active.** You must also tick **WAF-DDOS Protection** on the Security tab of the program in Cloud Manager. Check the CDN log for a `rules` value with a `waf` attribute to confirm it is on.
- **Adobe's current starter set** blocks the `ATTACK-FROM-BAD-IP` flag straight away, logs the broader `ATTACK` flag, and adds per-IP rate limits in log mode (100 requests per second to origin, 500 per second overall).
- **Rate limits are per CDN point of presence,** in requests per second, with a window of 1, 10 or 60 seconds. A limit that looks high globally can still trip in one POP.
- **Start in log mode and tune from the logs.** CDN logs arrive up to five minutes late, and WAF matches appear only for cache misses and passes.
- **Handle false positives with allow rules** that switch off specific WAF flags for a path, not by turning the WAF off.
- **Know the precedence.** Cloud Manager IP allowlists beat traffic filter rules, allow rules beat block rules, and a block returns HTTP 406 by default.
- **Blocking by country is a legal and business decision,** not a default. Adobe's OFAC example is an example.

## What you get, and what you pay for

Traffic filter rules act at the Adobe-managed CDN, before the cache and before Dispatcher. Adobe lists typical uses: restricting a domain to internal traffic before a site goes live, rate limiting to blunt volumetric attacks, and keeping known-malicious IP addresses away from your pages.

| | **Standard traffic filter rules** | **WAF traffic filter rules** |
|---|---|---|
| **Who can use them** | All AEM as a Cloud Service Sites and Forms customers | Customers with **Extended Security** or **Extended Security for Healthcare** licences |
| **They match on** | IP, hostname, path, user agent, headers, query parameters, country, tier | All of that, plus **WAF flags** |
| **Rate limits** | Yes | Not combinable: rate limit rules cannot reference WAF flags |
| **Extra step** | None | Tick **WAF-DDOS Protection** on the Security tab in Cloud Manager |

Adobe notes that the former names were WAF-DDoS Protection and Enhanced Security. Older documentation, tutorials and even Cloud Manager labels may still use them.

Two layers sit around this. The Adobe-managed CDN absorbs network-layer (layers 3 and 4) attacks by default, and Adobe's operations team gets alerted to attacks that affect availability. Application-layer (layer 7) protection is yours to configure, at the CDN with traffic filter rules, at the Apache layer with Dispatcher filters or ModSecurity, and in the application itself. I will come back to who does what.

### The rule structure in 60 seconds

Rules live in `cdn.yaml`, in a file of `kind: "CDN"`, under `data.trafficFilters.rules`, and deploy through a Cloud Manager config pipeline to dev, stage and production (to an RDE by command line). Each rule has a `name` (up to 64 characters, alphanumerics and hyphens), a `when` condition, an `action`, and optionally a `rateLimit`.

```yaml
kind: "CDN"
version: "1"
data:
  trafficFilters:
    rules:
      - name: "path-rule"
        when:
          allOf:
            - { reqProperty: path, equals: /block-me }
            - { reqProperty: tier, equals: publish }
        action:
          type: block
      - name: "Enable-SQL-Injection-and-XSS-waf-rules-globally"
        when: { reqProperty: path, like: "*" }
        action:
          type: block
          wafFlags: [ SQLI, XSS ]
```

That is Adobe's own example: the first rule is a standard rule, the second is a WAF rule. The three actions are `log` (the default if you omit it), `allow` and `block`. `block` returns HTTP **406** unless you set a `status`.

Four facts from Adobe's documentation drive the rest of this post:

1. **Allow beats block.** If an allow rule and a block rule both match, the allow wins. This is what lets you carve out exceptions.
2. **Cloud Manager IP allowlists beat traffic filter rules.** A request from an allowlisted IP is not blocked by your rules.
3. **There are no secrets in the file.** Anyone with access to the repository can read it.
4. **WAF matches appear in CDN logs only for misses and passes, not hits.** A cached response never reaches the WAF inspection, so a log-based count of WAF matches understates what is out there.

## Turn it on, and prove it is on

If you have the licence, the single most common gap is that the feature is off. Licensing does not activate it. In Cloud Manager, edit the program, open the Security tab and check **WAF-DDOS Protection**. You can change this at any time.

To confirm it is active, look in the CDN logs once traffic is flowing for entries whose `rules` property contains a `waf` attribute. Adobe notes the attribute appears once WAF is active, even before you deploy any WAF rules. That is also a useful monitoring signal: if `waf=` ever disappears from your logs, something changed.

Even with no WAF rules deployed, the `waf` attribute lists any flags detected on a request. Adobe says this is deliberate, to give you insight into rules you might want to declare. In practice it means you can **see what the WAF would have caught before you decide to act on it**. That is the foundation of everything below.

## Adobe's current starter set

In July 2025 Adobe changed its recommendations. The current starter rules, which I use as a baseline, are these. I have kept Adobe's names and values.

### Standard rules: rate limits

```yaml
kind: "CDN"
version: "1"
data:
  trafficFilters:
    rules:
      # Per client IP: average of 100 requests per second to origin over 10 seconds
      - name: limit-origin-requests-client-ip
        when:
          reqProperty: tier
          equals: 'publish'
        rateLimit:
          limit: 100
          window: 10
          count: fetches
          penalty: 300
          groupBy:
            - reqProperty: clientIp
        action: log
      # Per client IP: average of 500 requests per second overall over 10 seconds
      - name: limit-requests-client-ip
        when:
          reqProperty: tier
          equals: 'publish'
        rateLimit:
          limit: 500
          window: 10
          count: all
          penalty: 300
          groupBy:
            - reqProperty: clientIp
        action: log
        alert: true
```

Both start in `log` mode. The comments in Adobe's own file say "block client for 5m", which is what the rule would do once you switch the action to `block`.

### WAF rules: two flags, two modes

```yaml
      # Likely attack traffic that also comes from suspected-bad IPs: safe to block at once
      - name: attacks-from-bad-ips-globally
        when:
          reqProperty: tier
          in: ["author", "publish"]
        action:
          type: block
          wafFlags:
            - ATTACK-FROM-BAD-IP
      # Likely attack traffic from any IP: log first, block after you see no false positives
      - name: attacks-from-any-ips-globally
        when:
          reqProperty: tier
          in: ["author", "publish"]
        action:
          type: log
          wafFlags:
            - ATTACK
```

The logic: `ATTACK` aggregates the attack flags (SQLI, CMDEXE, XSS and others). `ATTACK-FROM-BAD-IP` is the same, but only when the request also matches `BAD-IP`, so a request has to look like an attack **and** come from a known-malicious address. That combination has so few false positives that Adobe says it is safe to block immediately. The broader `ATTACK` flag you log first.

Adobe adds a note that false positives on `ATTACK` are rare, and that a practical strategy for some organisations is to block everything suspicious straight away and use log analysis to add allow rules for legitimate traffic. Your tolerance for risk decides. For a revenue-critical checkout, I log first. For a brochure site with no forms, I am happier to block early.

### What I leave out of the copy-paste

Adobe's file includes an example that blocks a list of OFAC-sanctioned countries by `clientCountry`. It is an example, and the list is a business and legal decision. I include it only when legal has given me the list in writing and a named owner. A country rule is also a rule that will block a customer on a VPN, and you want to hear about that from your logs, not your customers.

The pre-2025 recommended WAF rule, which logged a longer list of individual flags (TRAVERSAL, CMDEXE-NO-BIN, XSS, LOG4J-JNDI, BACKDOOR, USERAGENT, SQLI, SANS, TORNODE, NOUA, SCANNER, PRIVATEFILE and NULLBYTE), is still valid. If you already run it, Adobe's tutorial discusses migrating to the new set. I keep the old list in log mode as an observation rule for a while, because the flag names in the log show me which kinds of probes arrive.

## Rate limits: the details that bite

Rate limits are where I see the most misunderstanding. From Adobe's documentation:

| Property | Allowed values | Meaning |
|---|---|---|
| `limit` | Integer from 10 to 10,000 | Request rate **per second, per CDN POP**, at which the rule triggers |
| `window` | 1, 10 or 60 (default 10) | Sampling window in seconds; accuracy improves with a bigger window |
| `penalty` | 60 to 3600 (default 300) | Seconds for which matching requests are blocked, rounded to the minute |
| `count` | `all`, `fetches`, `errors` (default `all`) | Edge traffic, origin traffic, or number of errors |
| `groupBy` | Array of getters | Aggregate counters by a property such as `clientIp` |

Three things follow.

**It is per POP.** Adobe's example: Montreal, Miami and Dublin see 80, 90 and 120 requests per second, and the limit is 100. Only Dublin is rate limited. A distributed flood across many POPs can stay under a per-POP limit, and a single busy client in one POP can trip it. Design for the traffic pattern you actually see.

**The window trades speed for accuracy.** Adobe says to expect about 50% accuracy on a 1-second window and 90% on a 60-second window. For protection against sustained floods, 10 or 60 seconds is the right choice. A 1-second window is for bursts, and it is noisy.

**`count` decides what you are protecting.** `all` counts edge traffic, so a client hammering cached pages trips it. `fetches` counts requests that reach the origin, so it targets cache-busting floods and expensive uncached paths without punishing a client that fetches a lot of cached content. `errors` is useful for credential-stuffing patterns that produce many 4xx or 5xx responses.

### Choosing a limit from your own logs

Do not copy 100 or 500 blindly. Measure the busiest legitimate client per POP and set the limit comfortably above it. A rough way, from a downloaded CDN log, to find the busiest per-second origin-bound clients per POP:

```bash
jq -r 'select(.cache != "HIT") | [.cli_ip, .pop, (.timestamp[0:19])] | @tsv' cdn.log \
  | sort | uniq -c | sort -nr | head -20
```

The first column is the number of non-hit requests that client made in one second at that POP. Look at the top of the list. If your busiest legitimate client (an office behind a proxy, a partner integration, your own monitoring) reaches 40 per second, a limit of 100 leaves headroom, and a limit of 50 does not. Remember that corporate proxies and NAT gateways put many people behind one IP.

## Tuning from CDN logs

This is the loop in the diagram, and it is the part that turns a copied file into a policy.

![A six-step loop for tuning traffic filter and WAF rules: deploy in log mode, let traffic hit the rules, download CDN logs, analyse what matched, add allow rules for false positives, then switch to block and add alerts, with precedence of IP allowlist, allow rules and block rules]({{ '/assets/img/blog/aem-cloud-service-waf-traffic-filter-rules-starter-set/01-tuning-loop.svg' | relative_url }}){: width="1200" height="540" loading="lazy" decoding="async"}

### What the log gives you

Every CDN log entry is a JSON line. The fields that matter here are `rules`, `cache`, `status`, `url`, `cli_ip`, `req_ua`, `cli_country` and `pop`. The `rules` value has this pattern:

```text
"rules": "match=<names of matching rules>,waf=<WAF flags detected>,action=<log|allow|block>"
```

Adobe's two examples show both kinds of match. A standard rule match:

```json
{ "url": "/block-me", "cache": "PASS", "status": 406,
  "rules": "match=path-rule,action=blocked" }
```

A WAF match, with the flag that fired:

```json
{ "url": "/?sqli=%27%29%20UNION%20ALL%20SELECT%20NULL--%20fAPK", "cache": "PASS", "status": 406,
  "rules": "match=Enable-SQL-Injection-and-XSS-waf-rules-globally,waf=SQLI,action=blocked" }
```

Note the status: a block returns 406, the default. Logs are delayed by up to five minutes, so wait before you conclude a rule did nothing.

### A six-question review

After a few days in log mode, including a peak period, I ask six questions of the logs. The [CDN log analyser]({{ '/tools/cdn-log-analyser/' | relative_url }}) answers most of them directly: load the downloaded files and open the rule, WAF flag, heaviest client and bot sections.

| Question | Where to look | What it tells you |
|---|---|---|
| Which rules matched, and how often? | The `match=` names | Which rules are doing work, and which never fire |
| Which WAF flags appear, even without rules? | The `waf=` values | What the WAF sees, so which rules to add |
| Which paths do matches concentrate on? | `url` for matched requests | A search box that looks like SQLI, an upload form that looks like CMDEXE |
| Which clients match? | `cli_ip`, `req_ua`, `cli_country` | Scanners, your own tools, a partner integration, a customer on a VPN |
| Are the matches real attacks? | Request URLs and user agents | True or false positive |
| Are there heavy clients that no rule catches? | Top clients by request count | Candidates for a rate limit |

For each match I decide one of three things: it is a true positive and the rule stays; it is a false positive on a specific path or flag, and I add an allow rule; or it is a real client I did not expect, and the problem is elsewhere.

### Allow rules without turning protection off

Here is the detail that saves teams from disabling the WAF. An `allow` action can carry `wafFlags`. Adobe's documentation says that if `wafFlags` is present on an allow action, it **disables the specified WAF protections** and processing continues to the further rules. So you can switch off one flag for one path:

```yaml
      - name: allow-search-terms-on-search-page
        when:
          allOf:
            - { reqProperty: tier, equals: publish }
            - { reqProperty: path, like: "/content/northwind/*/search*" }
        action:
          type: allow
          wafFlags: [ SQLI ]
```

This is a fictional example: a search page where customers type phrases that resemble SQL. The rest of the site keeps SQLI protection. Keep these allow rules narrow, name them for the reason, and revisit them. An allow rule that matches `path like "*"` with `wafFlags` is a global switch-off dressed as an exception.

An allow rule **without** `wafFlags` stops further rule processing for matching requests, which is a much blunter instrument. Use it for fixed, trusted sources and for monitoring IPs, and remember that Cloud Manager IP allowlists already sit above all of this.

### Moving to block

When a rule has run in log mode through a peak period and its matches are all true positives or covered by allow rules, switch `action` to `block`. Do it one rule at a time. Add `alert: true` where you want a human told: Adobe sends an Actions Center notification if the rule is triggered ten times in a five-minute window, and then not again until the next day (UTC).

```yaml
      - name: attacks-from-any-ips-globally
        when:
          reqProperty: tier
          in: ["author", "publish"]
        action:
          type: block
          wafFlags:
            - ATTACK
          alert: true
```

Adobe also enables a default alert for a traffic spike at the origin from the same IP, and blocks that IP if the threshold is met. You can disable that alert with `defaultTrafficAlerts: false` under `trafficFilters`. I leave it on and add rate limits so my own rules act before Adobe's.

### CVE rules

If WAF is licensed, Adobe applies blocking rules for many known CVEs automatically, and adds new ones soon after they are found. You do not configure them, and a request that matches one appears in the corresponding CDN log entry as a `CVE` flag combined with the specific CVE flag. If a CVE rule breaks a legitimate request, you contact Adobe support, not your own `cdn.yaml`.

## Where this fits: CDN, Dispatcher and the application

Traffic filter rules are one layer. Treat them as defence in depth, not a replacement for the others.

| Layer | Good at | Not good at |
|---|---|---|
| **CDN traffic filters and WAF** | Volumetric abuse, known attack signatures, bad IPs, bots, per-client rate limits | Business logic, authorisation, anything inside a valid request |
| **Dispatcher filters** | Allowlisting which paths, selectors and extensions reach publish | Rate limiting, signature detection |
| **ModSecurity at the Apache layer** | Rule-based inspection when you cannot use the licensed WAF | Volumetric traffic; it sits behind the CDN |
| **AEM and application code** | Authentication, authorisation, input validation | Stopping floods before they cost you |

**Bots, beta features.** CAPTCHA challenges and bot-category WAF flags are in beta, for Extended Security customers only (as of December 2026). Adobe's 2026.11.0 release notes say CAPTCHA challenges can be added to traffic filter rules at the origin, and a new set of WAF flags lets you log or block requests by bot type. To join the beta, the notes give the contact aemcs-waf-adopter@adobe.com. Adobe's main traffic filter page did not yet document them when I last checked, so treat the detail as subject to change.

My [Dispatcher filter tester]({{ '/tools/aem-dispatcher-filter-tester/' | relative_url }}) checks the Dispatcher layer, and the [Dispatcher post]({{ '/blog/2026/11/dispatcher-on-aem-as-a-cloud-service-caching-and-invalidation/' | relative_url }}) explains it. The next post in this series covers {% include post-link.html url="/blog/2027/01/aem-pen-test-findings-and-how-to-fix-them/" text="the pen-test findings I see on every AEM site" date="19 January" %}, most of which the Dispatcher and application layers should catch regardless of the WAF. And the [HTTP header inspector]({{ '/tools/http-header-inspector/' | relative_url }}) checks the response-header side of the same problem.

## A rollout plan

| Week | Environment | Actions |
|---|---|---|
| **1** | Dev | Deploy the starter set in log mode. Simulate probes with a scanner or curl. Confirm `waf=` and `match=` appear in the logs |
| **2** | Stage | Run your normal test suite and a load test. Check the logs for matches on your own traffic |
| **3** | Production | Deploy in log mode. Block only `ATTACK-FROM-BAD-IP`. Add the log-mode rate limits |
| **4** | Production | Review a full week of logs with the analyser. Add allow rules for false positives. Set rate-limit values from measured traffic |
| **5** | Production | Switch `ATTACK` and the rate limits to block, one at a time. Add `alert: true` to the ones you want a human told about |
| **Ongoing** | All | Monthly log review. Re-tune after releases that add forms or search. Revisit allow rules |

The timeline is my usual cadence, not an Adobe requirement. Adobe's own process is the same sequence: log mode, analyse, fix false positives, block, monitor.

## Mistakes I keep seeing

- **WAF licensed but not enabled.** The Security tab checkbox is easy to miss.
- **Rules in block mode on day one.** The first false positive is always a customer or an executive.
- **Copying the rate limits unchanged.** The numbers must come from your traffic, per POP.
- **Reading a log that has only misses and passes and calling it the whole picture.** WAF matches on cache hits are invisible.
- **A global allow rule created to silence one noisy URL.** It silences the protection for everything.
- **Putting secrets in `cdn.yaml`.** Anyone who can read the repository can read them.
- **Country blocks without legal sign-off.** They block legitimate customers and create compliance questions.
- **No owner.** A log-mode rule that nobody reviews is decoration.

## For AEM teams

If you are starting from nothing, deploy Adobe's starter set in log mode this week, make a calendar entry to review the logs in seven days, and name an owner for the file. If you have the WAF licence, confirm it is switched on by looking for `waf=` in a production log. If you have bot or content-request concerns, the [AI crawlers post]({{ '/blog/2026/11/ai-crawlers-bot-traffic-content-requests-caching-aem/' | relative_url }}) covers how the same rules control crawlers, and the lesson on [the CDN and cdn.yaml]({{ '/learn/aem/cdn-and-cdn-yaml/' | relative_url }}) covers the config pipeline. For the surrounding observability, the post on {% include post-link.html url="/blog/2027/01/observability-on-aem-cloud-service-log-forwarding-cdn-logs-alerts/" text="observability on AEM as a Cloud Service" date="8 January" %} covers forwarding CDN logs somewhere you can alert on them.

## Closing thought

A WAF is not a product you buy, it is a feedback loop you run. Adobe gives you good starter rules, an honest log of everything that matches and a safe way to carve out exceptions. The teams that benefit are the ones that read the log, fix the false positives, and only then turn on blocking. The ones that do not spend their time explaining to customers why they received an HTTP 406.

If you want a second pair of eyes on your CDN security configuration, [get in touch](/contact/).

### References

- [AEM as a Cloud Service 2026.11.0 release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) (Experience League)
- [Traffic filter rules including WAF rules](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/security/traffic-filter-rules-including-waf) (Adobe Experience League, updated 27 October 2026)
- [Configuring traffic at the CDN](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/content-delivery/cdn-configuring-traffic) (Adobe Experience League)
- [Logging for AEM as a Cloud Service: CDN log](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/logging) (Adobe Experience League)
- [Traffic filter and WAF rules tutorials](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/security/traffic-filter-and-waf-rules/overview) (Adobe Experience League)
- [Using config pipelines](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/operations/config-pipeline) (Adobe Experience League)
- [Actions Center](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/operations/actions-center) (Adobe Experience League)
- [Understand Cloud Service content requests](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/using-cloud-manager/content-requests) (Adobe Experience League)
