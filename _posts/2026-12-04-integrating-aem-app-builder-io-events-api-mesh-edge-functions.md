---
layout: post
title: "Integrating AEM with everything else: App Builder, I/O Events, API Mesh, Edge Functions or a custom service"
seo_title: "AEM Integration Architecture: App Builder, Events, Edge Functions"
description: "How to choose an AEM integration style in 2026: App Builder, AEM Events, API Mesh, Edge Functions or custom code, with verified limits, failure modes and a decision guide."
ai_summary: "AEM integrations go wrong when teams pick a tool before they decide who starts the interaction. There are three starting points: a visitor's request, a change in AEM, or AEM calling out. A visitor-time read belongs at the edge or in the browser (AEM Edge Functions, an EDS edge worker or an API), a change in AEM belongs on AEM Events delivered by webhook, Adobe I/O Runtime or the Journaling API, and AEM calling out belongs in a Sling servlet, Sling Job or non-blocking App Builder action. Verified limits matter: Adobe I/O Runtime blocking actions stop at 60 seconds, default to 256 MB and cap payloads at 1 MB; I/O Events webhooks time out at 10 seconds and retry for up to 24 hours; the Journaling API keeps events for 7 days; AEM Edge Functions run on Fastly Compute with a 120-second wall-time cap and 32 outbound fetches. Adobe states AEM Events have no SLA and no guarantee of completeness, so every event-driven design needs idempotent handlers and a scheduled reconciliation."
date: 2026-12-04 10:00:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: integration
image: /assets/img/og/integrating-aem-app-builder-io-events-api-mesh-edge-functions.png
tags: [AEM as a Cloud Service, Integration, App Builder, Adobe I/O Events, API Mesh, Edge Functions, Architecture]
---

Every AEM programme I join has an integration list. A CRM that wants new content. A PIM that owns product data. A search engine, a pricing service, a consent platform, a form backend. And on every programme, somebody has already picked a tool for the whole list: "we'll use App Builder for everything", or "we'll write a servlet", or "we'll put it all in the edge worker".

That is the mistake. Integration is not one problem. A live stock level that must appear in 200 ms, a product update that has to reach a PIM within a minute, and a nightly import of 40,000 assets are three different problems with different failure modes. The tool should follow from the shape of the problem.

This post gives you a way to pick: start with who starts the interaction, then check the limits and failure modes of the option you reach. I verified the limits against Adobe's documentation in late 2026, and I flag where documentation and reality are likely to differ.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Ask who starts the interaction.** A visitor's request, a change in AEM, or AEM calling out. Each has a natural home, and most integration pain comes from using the wrong one.
- **Visitor-time reads belong at the edge or in the browser.** Use AEM Edge Functions, an Edge Delivery Services edge worker, or a browser call to an API. Do not make the AEM publish tier fetch live data on every page view.
- **Changes in AEM belong on AEM Events.** Deliver them by webhook, Adobe I/O Runtime action or the Journaling API. Adobe states there is **no SLA and no guarantee of completeness**, so reconcile on a schedule.
- **AEM calling out is the riskiest direction.** Keep it for author-time lookups and background work, with tight timeouts, Sling Jobs for anything long and advanced networking only when you need a fixed IP, VPN or non-HTTP port.
- **Know the limits.** Runtime blocking actions stop at 60 seconds; webhook deliveries time out at 10 seconds (60 for Runtime actions); the Journaling API keeps events for 7 days; Edge Functions stop at 120 seconds of wall time and 32 outbound fetches.
- **API Mesh is an aggregation layer, not a default.** Use it when several backends must be queried as one GraphQL endpoint.
- **Design every handler for duplicates, timeouts and replays.** Idempotency and a reconciliation job matter more than the transport you choose.

## The three questions that choose the style

Before comparing products, answer three questions about each integration.

**1. Who starts it, and when?** A visitor loading a page (request time), a change inside AEM such as a publish or an asset update (event time), or AEM needing something from elsewhere, such as an author picking a product (call-out time).

**2. Does anyone wait?** If a person or a page render waits for the answer, you have a latency budget and a timeout. If nobody waits, you can retry, queue and batch.

**3. Who owns the code and the pager?** Adobe-hosted runtimes (App Builder, Edge Functions) move operations to a platform you configure but do not run. Code inside AEM is deployed through your Cloud Manager pipeline and shares AEM's lifecycle. Your own services and middleware are fully yours.

![Decision guide for choosing an AEM integration style by who starts the interaction: a visitor's request, a change in AEM, or AEM calling out, with the recommended option for each case]({{ '/assets/img/blog/integrating-aem-app-builder-io-events-api-mesh-edge-functions/01-integration-decision-guide.svg' | relative_url }}){: width="1200" height="690" loading="lazy" decoding="async"}

## The options, in plain terms

| Option | What it is | Runs where | Good for | Watch out for |
|---|---|---|---|---|
| **Browser call** | Front-end code calls an API directly | Visitor's browser | Non-sensitive, per-user data after page load | CORS, exposed keys, SEO and AI crawlers that do not run scripts |
| **AEM in-process** | Sling servlet or OSGi service calls out | AEM JVM | Author-time lookups, small background syncs | Latency on the request path, shared lifecycle, egress networking |
| **App Builder (Adobe I/O Runtime)** | Serverless Node.js actions plus UI extensions | Adobe's serverless platform | Middleware, event handlers, custom APIs, AEM UI extensions | Hard time and payload limits, concurrency, cold starts |
| **AEM Events + Adobe I/O Events** | AEM emits state-change notifications; you subscribe | Adobe-hosted event service, your consumer | Pushing changes to CRM, PIM, search, OMS | No SLA, no completeness guarantee, limited event types |
| **API Mesh** | Gateway combining several APIs into one GraphQL endpoint | Adobe-hosted | Aggregating multiple backends for one front end | Another layer to govern; documented mainly alongside Adobe Commerce |
| **AEM Edge Functions** | JavaScript on the Adobe-managed CDN (Fastly Compute) | CDN edge | Request-time stitching, auth, geo or device logic | Per-environment limits, two cache layers, licensing terms |
| **Customer middleware or iPaaS** | Your own service, queue or integration platform | Your cloud | Complex orchestration, many systems, existing platform teams | You own everything, including operations |

None of these is "best". The table is a menu, and the diagram above is how I order from it.

## Visitor-time integrations: keep AEM publish out of the live path

The first rule: **AEM publish should serve cached content, not wait for a CRM**. If a page render depends on a live call, your cache hit ratio collapses and a slow backend slows your whole site. I covered the data-placement side of this in [When AEM content belongs outside the JCR]({{ '/blog/2026/11/when-aem-content-belongs-outside-the-jcr/' | relative_url }}). Here is the integration side.

### The edge: Edge Functions or an edge worker

Adobe documents **AEM Edge Functions** as JavaScript executed at the CDN layer, on the Adobe-managed CDN powered by Fastly Compute. They work with Edge Delivery Services and with the Java-stack AEM as a Cloud Service. Common uses in Adobe's documentation include personalising by geography or device, acting as middleware between the CDN and the origin, aggregating third-party API responses and composing server-rendered HTML from several backends.

You route traffic to a function with an origin selector in `cdn.yaml`:

```yaml
kind: "CDN"
version: "1"
data:
  originSelectors:
    rules:
      - name: route-stock-to-edge-function
        when: { reqProperty: path, equals: "/api/stock" }
        action:
          type: selectAemOrigin
          originName: edgefunction-my-edge-function
```

The limits that shape designs, from Adobe's documentation:

| Limit | Value |
|---|---|
| Wall time per execution | 120 seconds before termination |
| Compute time | Executions may be terminated at 1 second of computation |
| Average execution time | Must stay under 100 ms |
| Memory | 1 MB stack, 128 MB heap |
| Built artifact | 100 MB WebAssembly maximum |
| Outbound `fetch()` calls | 32 per execution |
| Functions | 1 per AEM as a Cloud Service environment; 3 per Edge Delivery Services program |
| Entitlement | Up to 5 Edge Function executions per licensed content request (check the current product description) |

Two design consequences. First, 32 outbound calls is a real ceiling for "stitch ten services into one page", so design fan-out deliberately. Second, there are **two independent cache layers**: the CDN cache in front of the function and the function's own fetch cache. A data change needs invalidation of both, which Adobe's caching guidance calls out explicitly.

If you run Edge Delivery Services on your own CDN, the equivalent is an edge worker on Cloudflare, Fastly, Akamai or CloudFront. My earlier post on [edge worker versus JSON2HTML]({{ '/blog/2026/10/aem-eds-edge-worker-vs-json2html/' | relative_url }}) compares that with publish-time overlays. When I wrote it, Adobe's documentation described Edge Functions as a beta; the current page I read does not carry that label, so check the status and the licence terms before you commit a design to it.

### The browser

For per-user, non-sensitive data loaded after first paint (recommendations, a cart count), calling an API from the browser is fine. The rules: no secrets in client code, a CORS policy you control, and an honest view of crawlers. AI and search crawlers often do not run your scripts, so anything you want indexed or cited must be in the HTML. The [agent-ready site]({{ '/blog/2026/11/agent-ready-aem-site-structured-content-nlweb-webmcp/' | relative_url }}) post goes deeper on that.

### Forms and writes

A visitor posting data should reach a backend built for it: an API, an App Builder web action or a form service. It should not post to AEM publish, which is a read-optimised, cache-fronted tier. Remember that blocking Runtime web actions stop at **60 seconds** regardless of the configured timeout, and that the payload limit is **1 MB**.

### Aggregation: API Mesh

API Mesh for Adobe Developer App Builder is an orchestration layer that combines private and third-party APIs into a single, queryable GraphQL endpoint, and it advertises WAF and DDoS protection for the APIs behind it. It earns its place when a front end needs data from three or four systems and you would otherwise write the same stitching code in every client. It does not earn its place for a single backend. Its documentation is oriented towards Adobe Commerce, so confirm the fit for AEM content sources before you plan around it.

## Change-time integrations: AEM Events

AEM Eventing is a cloud-native system in which AEM as a Cloud Service emits a state-change notification, such as a Content Fragment created, updated or deleted, and Adobe I/O Events delivers it to your consumer. It is available for AEM as a Cloud Service only, not for on-premise or Managed Services. Events are standardised JSON in the CloudEvents format, and the consumer runs outside the AEM JVM.

You have four ways to consume them:

| Method | Style | Notes |
|---|---|---|
| Webhook | Push | Your HTTPS endpoint receives each event as a POST |
| Adobe I/O Runtime action | Push | Serverless handler in an App Builder project |
| Amazon EventBridge | Push | Routes events into AWS |
| Journaling API | Pull | You poll at your own pace and process in bulk |

The numbers that matter:

- **Webhook timeout:** 10 seconds by default and 60 seconds for Runtime actions used as webhooks. The timeout includes connection setup, so a handler that answers in exactly 10 seconds still fails.
- **Retries:** each event is retried independently for up to 24 hours, with the first retry after one minute and the gap doubling to a maximum of 15 minutes.
- **Journaling retention:** 7 days.

### The sentence everyone should read

Adobe's own guide says there is **no Service Level Agreement for AEM Events**, and that transactionality is not part of the requirements, so there is no guarantee of absolute completeness. The example Adobe gives: an asset is downloaded, and if the environment restarts before the event is sent, the download completes but the event does not.

That is a deliberate trade-off for AEM's own performance, and it changes how you design. Events are a **fast signal**, not a ledger. Anything that must never be lost, such as an order or a legal publication record, needs a second path: a periodic reconciliation that compares the source of truth with the target and repairs gaps. I cover idempotent handlers, ordering and the outbox pattern in the {% include post-link.html url="/blog/2027/01/event-driven-aem-adobe-io-events-idempotency/" text="event-driven AEM post" date="29 January" %}, and the [event payload simulator]({{ '/tools/event-idempotency-simulator/' | relative_url }}) lets you rehearse duplicates and out-of-order delivery.

### When the event you need does not exist

The list of event types is documented in the AEM API specifications for Sites author, Assets author and Assets delivery events, and Adobe says it is being expanded on a rolling basis. If your trigger is not there, you have two fallbacks: poll an AEM API on a schedule, or run a Sling Job inside AEM. Both are less elegant, and both need the same reconciliation discipline.

## AEM calling out: the riskiest direction

When AEM publish or author makes a call to another system, you have tied AEM's availability to that system's. Sometimes that is unavoidable. An author picking a product from a PIM in a dialog needs a lookup. Rules I apply:

1. **Never on a cacheable page's render path.** If a call is needed per page view, move it to the edge or the browser.
2. **Tight timeouts and a fallback.** A slow backend should degrade a dialog, not hang an author thread.
3. **Long work goes to a Sling Job, not a thread.** Adobe's development guidelines say instances can be replaced at any time, background code must be resumable, and Sling Jobs give at-least-once execution. The [Sling Jobs post]({{ '/blog/2026/12/aem-cloud-service-sling-jobs-resumable-background-work/' | relative_url }}) covers it.
4. **Handle 429 properly.** When requests to AEM exceed healthy levels it returns HTTP 429, and callers should retry with exponential backoff. The same applies when AEM calls others.
5. **Networking is a program-level decision.** Advanced networking offers flexible port egress, a dedicated egress IP or a VPN. A program can provision only one of them, it is not available for sandbox programs, and the production environment must exist first. Non-HTTP traffic, such as a database connection, goes through port forwarding. I used that pattern in [connection pooling done right]({{ '/blog/2026/11/database-connection-pooling-hikaricp-pgbouncer/' | relative_url }}).

## App Builder: the Adobe-hosted middle

Adobe describes App Builder as an extensibility framework with three use cases: middleware (connecting external systems), core services extensibility (adding behaviour to default capabilities) and user experience extensibility (custom UIs and back-office apps). Under it sit Adobe I/O Runtime, a serverless platform, and Adobe I/O Events.

The limits that decide whether an action fits:

| Limit | Value |
|---|---|
| Blocking call (web action) timeout | 60 seconds, fixed |
| Non-blocking call timeout | Up to 3 hours |
| Memory per action | 256 MB default, 128 MB to 4096 MB |
| Payload, parameters and result | 1 MB each |
| Concurrent activations per namespace | 100 (exceeding returns HTTP 429) |
| Rate per namespace | 6,000 per minute by default |
| Local storage | 600 MB |
| Activation record retention | 7 days |
| Sequence length | 50 actions |

Two practical notes. A web action that takes longer than 60 seconds returns an error to the caller, but execution continues until it finishes or hits its own timeout, which can leave work half-visible. And Adobe keeps pre-warmed containers for the default Node version with 256, 512 or 1024 MB of memory, so actions with those settings avoid most cold starts.

App Builder suits **middleware you do not want to host**: normalising a PIM payload, signing requests to a partner, handling an AEM event, exposing a small API. It does not suit large file processing (1 MB payloads) or latency-critical paths where a cold start would hurt, which is where the edge wins.

## Failure modes: what happens when the other side is down

Pick the option, then run this table against it. It is the part teams skip, and the part that decides whether you get paged.

| Integration | Downstream is slow or down | Duplicates | Ordering | Lost messages |
|---|---|---|---|---|
| Browser call | Component fails; show a fallback | Not applicable | Not applicable | Not applicable |
| AEM in-process | Threads block; author or request path degrades | Possible if you retry | Under your control | Possible if instance recycles mid-work |
| App Builder action | Action times out; 429 on overload | Yes, retries happen | Not guaranteed | Depends on trigger |
| AEM Events (webhook) | Retries for up to 24 hours | **Yes, expect them** | **Not guaranteed** | **Possible: no SLA, no completeness guarantee** |
| Journaling API | Events wait up to 7 days | Possible on re-read | Read order is the journal order | If not read within 7 days |
| Edge Function | Falls back to cache or error; 120 s wall cap | Not applicable | Not applicable | Not applicable |
| Middleware or queue | Depends on your queue | Depends on design | Depends on design | Depends on design |

Three habits turn that table into a design.

**Timeouts everywhere, with a budget.** Give every hop an explicit timeout smaller than the caller's. If the page budget is 800 ms and the edge function calls two APIs, each gets well under 400 ms:

```js
// Browser or Node: fail fast, then serve a stale or default value
async function getStock(sku) {
  try {
    const res = await fetch(`/api/stock/${encodeURIComponent(sku)}`, {
      signal: AbortSignal.timeout(400),
    });
    if (!res.ok) throw new Error(`stock ${res.status}`);
    return await res.json();
  } catch (err) {
    return { sku, available: null, source: 'fallback' };
  }
}
```

**Idempotent handlers.** Every consumer must treat a repeated event as a no-op. A deduplication key on the event ID, or an upsert by business key, is usually enough.

**Reconciliation.** A scheduled job compares source and target and repairs differences. It is the only thing that makes "no completeness guarantee" acceptable, and it is cheap compared with explaining a missing record.

## Security and ownership

- **Authentication.** AEM Events subscriptions in the Adobe Developer Console use an OAuth Server-to-Server credential, and the role must be enabled for the environment in the Admin Console. Treat those credentials like any production secret.
- **Secrets.** Keep them in Cloud Manager secret variables, Edge Function secrets or App Builder environment configuration. Never in client JavaScript or in a repository. Edge Function secrets are referenced from a Cloud Manager secret, not stored in the YAML.
- **Network trust.** If a backend allows only known IPs, remember that the CDN has egress addresses with their own limits, and that AEM needs advanced networking for a dedicated IP.
- **Data protection.** Events and payloads can carry personal data. Decide what the event contains before you send it, and what each consumer is allowed to keep.
- **Ownership.** Write down who is paged for each integration. "The platform team" is not an answer if three teams share an App Builder namespace.

## A worked example: Northwind's four integrations

Northwind is a fictional retailer on AEM as a Cloud Service. The programme has four integration requests.

| Need | Starts with | Waiting? | My choice | Why |
|---|---|---|---|---|
| Live stock on product pages | Visitor request | Yes, 400 ms budget | Edge Function with a short cache and a fallback | Keeps publish cached; stock is not authored content |
| Published product fragments to the PIM | Change in AEM | No | AEM Events to an App Builder action, plus a nightly reconciliation | Event is a fast signal; reconciliation covers misses |
| Price lookup in the author dialog | AEM calls out | Yes, author waits | Sling servlet with a 2 s timeout and a manual-entry fallback | Author-time only, never on a cached path |
| Newsletter sign-up to the CRM | Visitor action | Yes | Browser to an App Builder web action; queue behind it | Keeps writes off publish; action returns fast and queues the slow part |

Notice what is absent: one tool for everything. Three of the four use different runtimes, and all four share the same habits: timeouts, idempotency and a named owner.

## A decision guide

| If this is true | Prefer |
|---|---|
| The data must be on the page within a few hundred milliseconds and changes often | Edge Function or edge worker with a short cache |
| The data is per-user, non-sensitive and not needed for SEO | Browser call after load |
| A change in AEM must reach another system within about a minute | AEM Events plus reconciliation |
| You need bulk processing at your own pace | Journaling API (pull) |
| The trigger event type does not exist | Poll an AEM API or use a Sling Job, with reconciliation |
| Several backends must be combined into one query | API Mesh or edge stitching |
| Work runs longer than a minute | Non-blocking App Builder action or Sling Job |
| Backend needs a fixed IP, VPN or non-HTTP port | Advanced networking |
| Orchestration spans many systems with an existing platform team | Customer middleware or iPaaS |

## Mistakes I keep seeing

- **One integration pattern for the whole programme.** A tool choice made before the problem list.
- **A live call on a cacheable page.** It looks fine in dev and removes your cache hit ratio in production.
- **Treating AEM Events as guaranteed delivery.** Adobe says it is not, so a design that needs it to be is a defect.
- **No reconciliation job.** The first missed event becomes a data-quality incident.
- **Ignoring the 60-second wall.** A "simple" web action that proxies a slow report fails under load.
- **Secrets in the browser.** Keys that should be at the edge or in a backend end up in a bundle.
- **No owner.** The integration works until it does not, and nobody knows whose it is.

## For AEM teams

If you are an AEM-first team, the practical sequence is: list your integrations, classify each by starting point and waiting, pick from the diagram, then write the failure-mode row for each in your architecture decision records. Link each integration to a named owner and an alert. For headless delivery of content itself, see the post on {% include post-link.html url="/blog/2027/01/aem-content-fragment-delivery-openapi-vs-graphql/" text="Content Fragment delivery APIs" date="5 January" %} and the lesson on [persisted queries]({{ '/learn/aem/graphql-persisted-queries/' | relative_url }}). For asset processing that must run next to the binary, look at [Asset Compute microservices]({{ '/learn/assets/asset-compute-microservices/' | relative_url }}).

{% assign events_post = site.posts | where: 'url', '/blog/2027/01/event-driven-aem-adobe-io-events-idempotency/' | first %}
{% if events_post %}For the consumer-side failure cases, see [AEM Eventing, retries and the dual-write trap]({{ events_post.url | relative_url }}).{% endif %}

{% assign search_post = site.posts | where: 'url', '/blog/2027/03/aem-site-search-options/' | first %}
{% if search_post %}For indexing and visitor-facing search choices, see [AEM site-search options]({{ search_post.url | relative_url }}).{% endif %}

{% assign commerce_post = site.posts | where: 'url', '/blog/2027/03/aem-commerce-integration-options/' | first %}
{% if commerce_post %}For commerce-specific boundaries, see [AEM commerce integration options]({{ commerce_post.url | relative_url }}).{% endif %}

## Closing thought

The best integration architecture is rarely the cleverest. It is the one where each system talks to the others in the way that fits the problem: reads at the edge, changes as events, calls out rarely and carefully, and every handler safe to run twice. Choose by who starts the interaction, check the limits you will actually hit, and write down what happens when the other side is down.

If you are planning an integration landscape around AEM and want a second opinion on the choices, [get in touch](/contact/).

### References

- [Extending Adobe Experience Manager as a Cloud Service using Adobe Developer App Builder](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/configuring-and-extending/app-builder/extending-aem-with-app-builder) (Adobe Experience League)
- [App Builder and Adobe I/O Runtime: system settings and limits](https://developer.adobe.com/app-builder/docs/guides/runtime_guides/system-settings) (Adobe Developer)
- [Introducing cloud-native AEM Events in AEM as a Cloud Service](https://developer.adobe.com/experience-cloud/experience-manager-apis/guides/events/) (Adobe Developer)
- [AEM Eventing overview](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/overview) (Adobe Experience League)
- [Adobe I/O Events: webhook retries](https://developer.adobe.com/events/docs/common/retry-doc) (Adobe Developer)
- [Subscribe to events using journaling](https://developer.adobe.com/events/docs/guides/sdk/sdk-journaling) (Adobe Developer)
- [AEM Edge Functions](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/edge-functions) (Adobe Experience League)
- [API Mesh for Adobe Developer App Builder: overview](https://developer.adobe.com/graphql-mesh-gateway/mesh/) (Adobe Developer)
- [Configure advanced networking for AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/security/configuring-advanced-networking) (Adobe Experience League)
- [AEM as a Cloud Service development guidelines](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/development-guidelines) (Adobe Experience League)
- [Configuring traffic at the CDN](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/content-delivery/cdn-configuring-traffic) (Adobe Experience League)
