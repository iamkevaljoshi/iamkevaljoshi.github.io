---
layout: post
title: "Observability on AEM as a Cloud Service: log forwarding, CDN logs, OpenTelemetry and alerts"
seo_title: "AEM Cloud Service Observability: Logs, CDN Logs, OpenTelemetry"
description: "How to see what AEM as a Cloud Service is doing: the three log families, log forwarding setup, CDN log fields, the move to OpenTelemetry, and alerts worth having."
ai_summary: "Observability on AEM as a Cloud Service starts with knowing which layer writes which log. The CDN writes a CDN log with fields such as ttfb, cache status, status code, pop and rules. The Apache and Dispatcher layer, on publish only, writes an httpd access log, an httpd error log and a dispatcher log. AEM itself writes the Java error log, the request log and the access log. Requests answered by the CDN or the Dispatcher cache never reach the logs of the layers behind them. Adobe lets customers forward logs to Amazon S3, Azure Blob Storage, Datadog, Dynatrace, Elasticsearch and OpenSearch, HTTPS, New Relic, Splunk and Sumo Logic by deploying a logForwarding.yaml file through a Cloud Manager config pipeline, with secrets held as Cloud Manager environment variables. Adobe has replaced the built-in New Relic APM integration, which it disabled at the end of November 2026, with OpenTelemetry, currently in Limited Availability, which sends traces, metrics and WARN-and-above logs over OTLP/HTTPS and is configured with config/otel.yaml. Adobe's OpenTelemetry documentation does not list Dispatcher or CDN logs among the signals, and says log forwarding continues as a separate mechanism. The post covers log levels that may be changed, destinations and their gotchas, the CDN log, the OpenTelemetry timeline, built-in Actions Center alerts for traffic filter rules, and a starter set of alerts and dashboards."
date: 2027-01-08 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/observability-on-aem-cloud-service-log-forwarding-cdn-logs-alerts.png
tags: [AEM as a Cloud Service, Observability, Log Forwarding, CDN Logs, OpenTelemetry, Monitoring, Cloud Manager]
---

When a production page is slow or an editor says "it was working yesterday", the first question is always the same: where do I look? On AEM as a Cloud Service the honest answer is "in one of several places, depending on which layer handled the request", and many teams only discover that when they need the evidence.

This post sets out what Adobe documents about observability on AEM as a Cloud Service: which layer writes which log, what you may and may not change, how log forwarding works, how the CDN log helps, what is happening with application performance monitoring and OpenTelemetry, and which alerts are worth having. Facts are as of December 2026 from Adobe's logging, log forwarding and OpenTelemetry documentation.

If you want to analyse a CDN log without a logging platform, my [CDN log analyser]({{ '/tools/cdn-log-analyser/' | relative_url }}) works in the browser on exported files.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Three families of logs, written by three layers.** The CDN, the Apache and Dispatcher layer (publish only) and AEM itself. A request answered at an outer layer never appears in the logs of the inner ones.
- **Do not change the defaults.** Adobe asks you not to change the default log level (INFO), the log format or the default log file. Raise the level for your own packages, sparingly.
- **Forward logs to a platform you own.** Log forwarding is self-service: a `logForwarding.yaml` deployed through a Cloud Manager config pipeline, with secrets as Cloud Manager environment variables.
- **CDN logs need an explicit decision.** For Amazon S3, Dynatrace and New Relic they are forwarded only when you turn them on, until 26 January 2027, when an enabled `default` block starts forwarding them too. Set `cdn.enabled: false` if you do not want them. They come from Fastly IP ranges, never from your dedicated egress IP.
- **APM has changed.** Adobe disabled the built-in New Relic integration at the end of November 2026. OpenTelemetry is the replacement. It is in Limited Availability, needs access by email, and carries traces, metrics and WARN-and-above logs. Adobe's documentation does not list Dispatcher or CDN logs among them.
- **Do not send the same logs twice.** OpenTelemetry logs plus log forwarding to one destination produces duplicates.
- **Alert on symptoms.** Error rate, origin latency, cache hit ratio and rule matches. Use Adobe's Actions Center alerts for traffic filter rules, and build the rest in your logging platform.

## What writes which log

![A request flows from the visitor through the CDN, the Apache and Dispatcher layer and AEM. Each layer writes its own logs. Log forwarding sends them to a logging destination and OpenTelemetry sends traces, metrics and warning logs to an APM platform]({{ '/assets/img/blog/observability-on-aem-cloud-service-log-forwarding-cdn-logs-alerts/01-log-sources.svg' | relative_url }}){: width="1200" height="540" loading="lazy" decoding="async"}

| Layer | Logs | Forwarding source name | What it answers |
|---|---|---|---|
| **CDN** | CDN log | `aemcdn` | Cache hit or miss, status codes, latency at the edge, which rules matched, which country and point of presence |
| **Apache and Dispatcher** (publish only) | HTTP access, HTTP error, Dispatcher log | `aemhttpdaccess`, `aemhttpderror`, `aemdispatcher` | What reached the web tier, which Dispatcher action ran (cache hit or miss), how long it took |
| **AEM** (author and publish) | Java error log, HTTP request log, HTTP access log | `aemerror`, `aemrequest`, `aemaccess` | Your code's output, request and response pairs in order, a summary of requests AEM served |

Adobe states the consequence directly. Requests served from the Dispatcher cache or from the CDN are not reflected in the AEM logs, and requests served from the CDN are not reflected in the Apache logs. So an incident that looks quiet in `error.log` may be fully visible in the CDN log. Start from the outside and work inwards.

Two more practical points from the documentation:

- The HTTP access log and the Apache access and error logs are **not configurable**. The CDN log format is also fixed, though you can extend it with your own properties using request and response transformations in the CDN configuration.
- The Dispatcher and Apache logs exist **only on publish**.

## Log levels you may change, and what you may not

Adobe's rules are specific, and teams break them by habit.

1. **Keep the default AEM log level at INFO.** The default log configuration must not be modified from "INFO". You may set DEBUG for individual packages, sparingly, and return them to INFO when done.
2. **Keep the format and the file.** All logs must keep the default format and stay directed to `logs/error.log`. Do not change the other Apache Sling log manager properties, because that can cause availability issues.
3. **Use the recommended levels per environment type.** DEBUG for development, WARN for stage, ERROR for production for your own code. Settings are OSGi configurations in Git, targeted by run mode folders, and deployed by Cloud Manager.
4. **Dispatcher level** is set with `DISP_LOG_LEVEL` in `conf.d/variables/global.var`. The default is warn, and DEBUG is the maximum on Cloud Service, because trace is not supported.
5. **Debugging production** means changing the level in Git and deploying, then reverting and deploying again. That is slow on purpose. It is why you should log the right things at the right level from the start, and why [structured, searchable messages]({{ '/blog/2026/12/aem-cloud-service-sling-jobs-resumable-background-work/' | relative_url }}) in jobs and services pay off.

My [OSGi config generator]({{ '/tools/osgi-config-generator/' | relative_url }}) has a logger preset that produces a correct `.cfg.json` for a custom package and the right run mode folder.

## Getting at the logs

- **Cloud Manager** lets you download logs per environment and service. CDN logs appear in the Download Logs dialog when you select the author or publish service.
- **The command line** can tail logs through the Adobe I/O CLI.
- **Additional publish regions** have their own logs, and the region appears in the pod name after the environment id.
- **The local SDK** writes `error.log`, `request.log` and `access.log` under `crx-quickstart/logs`, and the Dispatcher container has its own logs. Set `DISP_LOG_LEVEL` when you start it.

For anything beyond a quick look, forward the logs.

## Log forwarding

Adobe supports forwarding AEM logs (including Apache and Dispatcher) and CDN logs to the destinations below.

| Destination | AEM and Dispatcher | CDN | mTLS |
|---|---|---|---|
| Amazon S3 | Yes | Beta | No |
| Azure Blob Storage | Yes | Yes | No |
| Datadog | Yes | Yes | No |
| Dynatrace | Yes | Beta | No |
| Elasticsearch and OpenSearch | Yes | Yes | Beta |
| HTTPS | Yes | Yes | Beta |
| New Relic | Yes | Beta | No |
| Splunk | Yes | Yes | Beta |
| Sumo Logic | Yes | Yes | No |

You forward logs to a platform you have licensed or host. Adobe's log forwarding documentation describes dev, stage and production environments and RDEs. I could not find a statement on sandbox programs either way, so confirm with Adobe before relying on it there.

### The setup

1. **Write `logForwarding.yaml`** with `kind: "LogForwarding"`, `version: "1"` and a block per destination. For Splunk it holds `enabled`, `host`, `token` and `index`.
2. **Keep secrets out of Git.** Tokens appear as `${{SPLUNK_TOKEN}}` and are declared as Cloud Manager secret environment variables with the service applied set to All, so author, publish and preview can all forward.
3. **Deploy with a config pipeline.** Create a targeted deployment config pipeline in Cloud Manager. Adobe is explicit that **Full Stack and Web Tier pipelines do not deploy this file**. RDEs use command line tooling.
4. **Use `cdn` and `aem` blocks** to override or disable one family. For example, send CDN logs to a different Splunk index, or set `aem.enabled: false` to forward only CDN logs.

### Gotchas worth knowing before you ship

- **CDN logs and cost.** For most destinations an enabled `default` block forwards both AEM and CDN logs. For Amazon S3, Dynatrace and New Relic, CDN log forwarding is in beta and, at the time of writing (December 2026), CDN logs are forwarded only when the `cdn` block sets `enabled: true` and Adobe has given you beta access. **This changes on Tuesday 26 January 2027:** Adobe says no access request is needed from then, and an enabled `default` block also forwards CDN logs to these three. If you do not want them, set `cdn.enabled: false` for that destination explicitly before that date and run the config pipeline. These vendors bill by ingested volume, and CDN logs can be large, so estimate volume first.
- **Advanced networking applies to AEM logs only.** You can send AEM and Dispatcher logs from a dedicated egress IP with `aem.advancedNetworking`. **CDN logs are sent directly from Fastly and never use your dedicated egress IP**, so a destination with an IP allow list needs Fastly's published ranges. Log forwarding does not work over advanced networking VPN connections.
- **Non-standard ports** need advanced networking and the port stated in the YAML. The default is 443.
- **Splunk sourcetype values** are `aemaccess`, `aemerror`, `aemrequest`, `aemdispatcher`, `aemhttpdaccess`, `aemhttpderror` and `aemcdn`. A firewall that terminates connections with invalid Splunk tokens can break Fastly's initial validation step.
- **Datadog** sets the source tag to the same names, and the service tag to `adobeaemcloud`, which you can override in `tags`.
- **Azure Blob Storage** needs a SAS token whose expiry is at least three months ahead when you deploy. If logs stop after working for a while, check whether the token expired.
- **HTTPS CDN logs** require your server to pass a one-time challenge: a request to `/.well-known/fastly/logging/challenge` must return an asterisk with a 200 status.
- **Elasticsearch and OpenSearch** use deployment credentials, not account credentials, and an optional ingest pipeline can route entries to dated indexes.
- **Migration from the legacy setup** changes some Splunk `sourcetype` values, so adjust searches and dashboards.

## The CDN log is your best first look

Adobe describes the CDN log as useful for cache hit ratio work and traffic filter rules. A forwarded entry contains these fields, plus `aem_program_id`, `aem_env_id`, `aem_tier` and `aem_env_type`:

| Field | Meaning |
|---|---|
| `timestamp` | When the request was logged |
| `ttfb`, `ttlb` | Time to first byte and time to last byte |
| `cli_ip`, `cli_country`, `cli_region` | Client address and location |
| `rid` | Request id |
| `req_ua` | User agent |
| `host`, `url`, `method` | What was requested |
| `res_ctype`, `status` | Response content type and status |
| `cache` | HIT, MISS or PASS |
| `res_age`, `pop` | Cache age and the point of presence |
| `rules`, `alerts`, `debug` | Which traffic filter rules matched. `alerts` and `debug` appear in current log entries, so check Adobe's CDN log reference for their exact meaning |

Questions this log answers quickly: What is the cache hit ratio by path? Which URLs are always MISS or PASS? Which user agents or IPs generate the most requests? Are errors coming from the CDN, or from the origin? What are the slowest `ttfb` values by point of presence?

Timestamps differ by destination. Most use an ISO 8601 string, while New Relic uses milliseconds since the Unix epoch. Build your parsing with that in mind.

The CDN log contains client IP addresses and user agents. Treat it as personal data in your retention and access policies.

## Application performance monitoring and OpenTelemetry

This is the part that caught teams out at the end of 2026.

**The change.** Adobe replaced the APM integration built into AEM as a Cloud Service (New Relic, managed by Adobe) with OpenTelemetry, an open standard for traces, metrics and logs. Under the new model you bring your own APM endpoint.

**Status.** Limited Availability. You request access by email to Adobe with your program and environment IDs. It works on production, stage and development environments. It is not available for RDEs, sandboxes or HIPAA-scoped environments.

**What it sends.**

- **Traces**, including inbound HTTP request spans, servlet and outbound HTTP and JDBC spans, and AEM framework spans for Sling request processing, component and HTL rendering and JCR queries.
- **Metrics** with standard names such as `jvm.memory.used`, `jvm.gc.duration`, `jvm.thread.count` and `http.server.request.duration`, plus AEM metrics under the `aem.` prefix that are being rolled out.
- **Logs** at WARN level and above, optional and independent of traces and metrics, carrying the trace and span ids of the request that produced them, so you can jump from an error to its trace.
- **Dispatcher and CDN logs:** Adobe's OpenTelemetry page does not list them among the signals, and says log forwarding continues as a separate mechanism. So treat log forwarding as the route for those logs.

**Configuration.** Add `config/otel.yaml` to the config pipeline repository with `kind: "Otel"`, the environment types, your provider `type`, the OTLP/HTTPS `endpoint` and the auth header. The credential lives in a secret environment variable named `OTEL_CUSTOMER_AUTH`. The pipeline validates the configuration and sends one test span named `otel-config-operator-validator`, which you can ignore.

**Dates and conflicts.**

- When Adobe enabled OpenTelemetry on an environment, the built-in New Relic integration stopped sending data from it. The two cannot run together.
- Adobe's release notes (2026.11.0) say the built-in New Relic APM integration was to be disabled at the end of November 2026, and that moving to OpenTelemetry is mandatory for organisations that used it. Adobe's OpenTelemetry page gave a move-back window until the end of November 2026. That window has closed, so OpenTelemetry is the only path. If you had not moved, check your APM data now.
- Dynatrace OneAgent, if installed, takes precedence and the pipeline rejects the OpenTelemetry configuration. You can remove OneAgent and still use Dynatrace as the OpenTelemetry destination.
- **If you send OpenTelemetry logs and forward logs to the same destination, you get duplicates.** Pick one path per destination.

Adobe lists OTLP/HTTPS-capable vendors, including New Relic, Grafana Cloud, Splunk Observability Cloud, Dynatrace, Datadog, Dash0, Honeycomb, Elastic Observability, Sumo Logic and ServiceNow Cloud Observability. Check your vendor's own documentation for the current endpoint and authentication details.

## Alerts

There are two layers.

### Alerts Adobe gives you

Traffic filter rules can raise an alert with `alert: true`. Per Adobe's documentation, a rule with an alert sends an Actions Center notification when it triggers ten times within a five-minute window, and then does not alert again for that rule until the next day (UTC). There is also a default alert for a traffic spike at the origin that suggests a DDoS attack. See my [traffic filter rules starter set]({{ '/blog/2026/12/aem-cloud-service-waf-traffic-filter-rules-starter-set/' | relative_url }}) for rules that use them.

Because an alert fires once a day per rule, it is a prompt to look, not a monitoring system.

### Alerts you build

In your logging or APM platform, alert on symptoms users feel, and calibrate against a baseline rather than guessing numbers.

| Signal | Source | Why |
|---|---|---|
| Share of 5xx at the CDN | CDN log `status` | The user-visible error rate |
| Origin errors and timeouts | CDN log (`status`, `cache` of MISS or PASS), Dispatcher log | Separates platform trouble from edge trouble |
| `ttfb` percentiles on cache MISS | CDN log | Origin latency as users feel it |
| Cache hit ratio for key paths | CDN log `cache` | A sudden drop means a release changed caching or invalidation |
| Rule matches | CDN log `rules` | Attack patterns or a rule that blocks real users |
| ERROR volume in AEM logs and new error signatures | `aemerror` | Regressions after a deploy |
| Sling job failures | `aemerror` | Background work that silently stops. See the [Sling Jobs post]({{ '/blog/2026/12/aem-cloud-service-sling-jobs-resumable-background-work/' | relative_url }}) |
| JVM memory and garbage collection | OpenTelemetry metrics | Capacity trouble before it becomes an outage |

Method: observe two weeks of normal traffic, alert when a signal leaves its normal range for several minutes, and review every alert after a month. An alert nobody acts on should be changed or deleted.

## Dashboards that earn their place

Three are enough to start:

1. **Edge health.** Request rate, status classes, cache hit ratio, `ttfb` percentiles by point of presence.
2. **Origin health.** MISS and PASS volume, origin latency, 5xx, Dispatcher cache actions, AEM ERROR count, JVM metrics.
3. **Release view.** The same panels with deployment markers, so each change has a visible effect.

Add environment type and tier as filters. The `aem_env_type` and `aem_tier` fields on forwarded logs exist for this.

## Mistakes I keep seeing

- **Looking in the wrong layer.** An empty `error.log` does not mean a quiet site.
- **Changing the default log level or format.** Adobe asks you not to.
- **Deploying `logForwarding.yaml` in the wrong pipeline.** It needs a config pipeline.
- **Putting a token in Git.** Use Cloud Manager secret variables.
- **Forgetting CDN logs come from Fastly.** IP allow lists and dedicated egress do not apply.
- **Forwarding everything without a budget.** Estimate ingestion first.
- **Enabling both OpenTelemetry logs and log forwarding.** Duplicates and cost.
- **Not noticing the APM change.** The built-in New Relic integration was switched off at the end of November 2026. If your APM data stopped, request OpenTelemetry access.
- **Treating the once-a-day alert as monitoring.**

## For AEM teams

Do these in order: forward the AEM and Dispatcher logs, decide about CDN logs with a volume estimate, build the edge health dashboard, set three symptom alerts, and get your OpenTelemetry position settled now that the built-in APM integration is gone. Write the whole setup into your runbook, including who owns the platform and who can change the pipeline.

## Closing thought

On a managed platform you cannot attach a debugger to production, so logs, traces and alerts are your debugger. The documentation is clear about which layer writes what and what you may change. Spend an afternoon making that visible in your own platform before the incident, not during it.

If you want a second pair of eyes on your AEM observability setup, [get in touch](/contact/).

### References

- [Logging for AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/logging) (Adobe Experience League)
- [Log forwarding for AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/log-forwarding) (Adobe Experience League)
- [OpenTelemetry for AEM](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/opentelemetry-apm-integration) (Adobe Experience League)
- [Observability via OpenTelemetry](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/observability-via-opentelemetry/opentelemetry-in-aem) (Adobe Experience League tutorial)
- [Traffic filter rules including WAF rules](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/security/traffic-filter-rules-including-waf) (Adobe Experience League)
- [Fastly public IP list](https://api.fastly.com/public-ip-list) (Fastly)
- [OpenTelemetry documentation](https://opentelemetry.io/docs/) (OpenTelemetry project)
