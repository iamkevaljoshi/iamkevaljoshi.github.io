---
layout: post
title: "Incremental AEM migration: strangler routing, canaries and rollback"
seo_title: "Incremental AEM Migration: Strangler and Canary"
description: "Move an AEM site in controlled slices with routing, canary checks, rollback rehearsals and SEO safeguards."
ai_summary: "An incremental AEM migration routes selected paths or cohorts to a new platform while retaining the old origin. Define ownership, cache behavior, session boundaries, SEO and reversible rollout steps; zero downtime is a goal requiring measurement, not a guarantee."
date: 2027-03-19 10:00:00 +0530
category: architecture
image: /assets/img/og/incremental-aem-migration-strangler-canary.png
tags: [AEM, Migration, CDN, SEO, Architecture]
---

A platform cutover does not have to move every page on the same night. A strangler approach moves bounded journeys to a new implementation while the old one continues to serve the rest. A canary limits exposure while the team checks whether a change is safe.

Neither pattern guarantees zero downtime. It reduces blast radius only when routing, state, monitoring and rollback are designed together.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>
{::options toc_levels="2" /}

## TL;DR

- Inventory public URLs and shared dependencies before dividing the site into slices.
- Use a controlled routing layer to direct each slice to the intended origin; validate mixed AEM and EDS support for the deployment.
- Keep authorization, cookies, caching and state consistent across both platforms.
- Define canary success criteria and rehearse rollback, including cache invalidation and content changes.
- Preserve SEO signals and monitor actual user journeys after each cutover.

![A routing layer directs a canary or selected path to a new origin while other requests use the old platform.]({{ '/assets/img/blog/incremental-aem-migration-strangler-canary/01-incremental-routing.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Create the seams

Choose a slice with clear ownership, limited shared state and measurable demand. Record page paths, assets, APIs, forms, redirects, authentication and the team responsible for each. Decide where content is authored during coexistence and how updates reach both implementations. Avoid dual writes unless consistency, conflict handling and recovery are explicitly designed.

| Decision | Question to answer |
|---|---|
| Routing | Which host and paths go to each origin? What is the default? |
| State | Where do sessions, forms and transactions live during coexistence? |
| Content | Which system is authoritative, and how are changes synchronized? |
| Cache | How are origin changes, cookies and invalidation handled? |
| Rollback | Who can switch back, how quickly, and what data must be reconciled? |

Adobe documents [CDN origin selectors](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/content-delivery/cdn-configuring-traffic) including AEM and Edge Delivery examples. Verify the supported rules, host headers, authentication forwarding and deployment process for your environment. Do not copy a routing rule blindly: path precedence, asset paths, APIs and default origin can change the outcome.

## Roll out and roll back deliberately

First compare the new implementation in a restricted test environment. Next move a low-risk path or an explicitly supported small cohort, then expand only after the agreed observation window. For an illustrative cohort of 1,000 requests, a 1% canary would represent approximately 10 requests; that is too small to establish reliability for many cases, and real traffic distributions vary. Define statistical and business thresholds before rollout.

Measure error rates, origin latency, cache hit behavior, form completion, authentication and key conversion paths. Split metrics by origin and route while respecting privacy. Check both synthetic journeys and real-user signals; establish a named decision maker and a stop condition.

Rehearse routing back to the old origin and purge or revalidate affected caches where necessary. Test old and new content after rollback, session continuity and any submitted data. Routing back cannot automatically undo orders, submissions or incompatible schema changes. Keep backwards-compatible interfaces and a reconciliation plan until rollback is no longer needed.

## Protect search and URLs

When the public URL stays the same, an origin change does not itself require a redirect. Check status codes, canonical tags, structured data, internal links, robots rules, hreflang, sitemaps and rendered content on both origins. Prevent preview hosts from becoming unintended indexed duplicates.

If URLs change, maintain a reviewed old-to-new map and use appropriate permanent redirects to equivalent destinations. Google's [site-move guidance](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) recommends keeping redirects for as long as possible, generally at least a year. Track crawl errors and indexing after each slice; see the [migration SEO plan]({{ '/blog/2027/01/website-migration-seo-plan-benchmark-day-90/' | relative_url }}).

Use the [redirect map builder]({{ '/tools/aem-redirect-map-builder/' | relative_url }}) and [CDN YAML validator]({{ '/tools/aem-cdn-yaml-validator/' | relative_url }}) as drafting aids, then validate generated rules against the deployed environment. The broader [AEM migration guide]({{ '/blog/2026/11/aem-on-premise-and-managed-services-to-aem-as-a-cloud-service-migration/' | relative_url }}) covers programme-level prerequisites.

## Common mistakes

- **Routing pages but forgetting their assets or APIs.** Test the whole journey.
- **Switching traffic before content ownership is clear.** Rollback may restore stale content.
- **Ignoring caches during a canary.** A cache may serve the wrong variant or hide a fault.
- **Treating a redirect map as the entire SEO plan.** Validate metadata, crawlability and indexing.
- **Calling rollback a DNS change only.** State and downstream side effects need recovery too.

Planning an incremental cutover? [Get in touch]({{ '/contact/' | relative_url }}).

### References

- [Configuring traffic at the CDN](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/content-delivery/cdn-configuring-traffic) (Adobe Experience League)
- [Strangler Fig](https://martinfowler.com/bliki/StranglerFigApplication.html) (Martin Fowler)
- [Site moves with URL changes](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) (Google Search Central)
