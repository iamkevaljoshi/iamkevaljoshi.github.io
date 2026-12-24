---
layout: post
title: "Replatforming without losing traffic: an SEO migration plan from benchmark to day 90"
seo_title: "Website SEO Migration Plan: Baseline to Day 90"
description: "A practical SEO migration plan for replatforming: benchmark organic traffic, map URLs, test redirects and parity, then monitor Search Console through day 90."
ai_summary: "A safe website migration treats SEO as a measured workstream from discovery through post-launch, not a redirect task on cutover day. Before the move, baseline Search Console clicks, impressions, landing pages, conversions, backlinks and indexability; inventory URLs from analytics, logs, sitemaps and crawls; then map each valuable old URL to its closest relevant destination. Test permanent server-side redirects, canonicals, robots directives, internal links, hreflang and sitemap output on the production-equivalent host. At launch, submit the new sitemap and use Search Console's Change of Address tool only for domain or subdomain moves. Monitor old and new URL cohorts through day 90, fix crawl and parity defects, update important inbound links, and keep redirects for as long as possible—Google recommends at least a year. No plan can guarantee unchanged traffic, but a baseline and page-level evidence make losses diagnosable."
date: 2027-01-19 10:00:00 +0530
category: seo-ai-search
image: /assets/img/og/website-migration-seo-plan-benchmark-day-90.png
tags: [SEO, Website Migration, AEM, Redirects, Search Console, Replatforming]
---

An SEO migration does not start when the new site goes live. It starts when someone decides to change the URLs, platform, domain, content model or page templates. The cutover is only the moment those changes become visible to search engines and customers.

The launch checklist I use for AEM covers the final two weeks. This article is the longer SEO workstream: how to build a baseline, map the old URLs to the new ones, test parity and redirects, and learn from the first 90 days. It complements my [AEM migration playbook]({{ '/blog/2026/11/aem-on-premise-and-managed-services-to-aem-as-a-cloud-service-migration/' | relative_url }}) and [AEM go-live checklist]({{ '/blog/2026/11/aem-go-live-checklist/' | relative_url }}); it does not repeat the platform migration steps or cutover-day checks.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Measure before changing anything.** Save a dated baseline for organic clicks, impressions, landing pages, conversions, indexed URLs and important backlinks.
- **Inventory URLs from more than one source.** Search Console, analytics, server/CDN logs, current sitemaps, CMS exports and a crawl each reveal pages the others miss.
- **Map page to page.** Send an old URL to its closest useful destination; do not send a large set of unrelated pages to the new home page.
- **Test the whole destination.** Redirects, status codes, canonical URLs, robots rules, internal links, hreflang and sitemap entries must agree on the new URL.
- **Keep the old URLs redirecting.** Google recommends permanent server-side redirects where possible, avoiding chains, and keeping redirects for as long as possible—generally at least a year.
- **Monitor both sites after launch.** Compare old and new URL cohorts in Search Console and logs, fix real failures first, and treat normal fluctuations differently from broken migrations.
- **A traffic guarantee is not credible.** The goal is to preserve useful pages and make any loss visible and diagnosable, not promise that rankings will never move.

![SEO migration timeline from a pre-move benchmark through URL mapping, rehearsal, cutover and day-90 monitoring]({{ '/assets/img/blog/website-migration-seo-plan/01-migration-timeline.svg' | relative_url }}){: width="1200" height="500" loading="lazy" decoding="async"}

## Phase 1: build a baseline you can compare

Take the baseline before launch decisions change URLs or remove old pages. Export enough history to account for seasonality; use a period that makes sense for the business rather than comparing one unusually good week with one unusually bad one.

Save these views with the date, filters and property recorded:

| Baseline | What to keep | Why it matters |
|---|---|---|
| Search Console | Clicks, impressions, queries, pages, countries and devices | Shows which search demand and landing pages are at risk |
| Analytics | Organic sessions, landing pages, conversions and revenue or leads | Connects search visits to business outcomes |
| URL inventory | Status, canonical, indexability, title, H1, language, internal links and last-modified date | Gives the team a page-level comparison set |
| Backlinks | Linking page, target URL and available authority/traffic data | Helps prioritise old URLs and external links to update |
| Technical health | Crawl errors, robots rules, sitemap coverage and redirect behavior | Separates migration defects from issues that existed before |

Use the same definitions before and after the move. If analytics consent changes, attribution changes, or the new site changes how conversions are counted, document that separately; otherwise the graph may look like an SEO loss when the measurement changed.

An export is not a forecast. Search demand, competitors and search results change too. The baseline gives you a reference so you can investigate, not proof that the migration caused every movement.

## Phase 2: assemble the full URL inventory

Start with the union of several sources:

1. **Current XML sitemaps** for URLs the site says are canonical and indexable.
2. **Search Console pages and queries** for URLs that receive impressions or clicks.
3. **Analytics landing pages** for pages that convert, including those with low search traffic.
4. **Server and CDN logs** for URLs people and bots actually request, including old campaign pages and assets.
5. **A crawl of the site** for internal links, canonicals, hreflang and page metadata.
6. **CMS exports and stakeholder lists** for pages that are important but poorly linked or currently blocked.
7. **Backlink data** for old URLs that other sites still reference.

Deduplicate by normalized URL, but retain the raw URL and the reason it was included. Do not remove query strings, case variants, trailing slashes or file extensions until you know whether the current server treats them as equivalent. Those variations may expose existing duplicate URLs or important redirect behavior.

For each old URL, capture its current response, canonical destination, indexability, language/market, traffic, conversion value, backlinks and content owner. This is your migration register. It is also the evidence that lets you distinguish "this page was deliberately retired" from "we forgot to migrate it."

## Phase 3: decide what each old URL becomes

Assign every inventoried URL one of four outcomes:

| Outcome | Use when | Expected behavior |
|---|---|---|
| **Migrate** | The page still serves a user or business need | Publish the page at the agreed destination and redirect the old URL |
| **Consolidate** | Several pages have overlapping intent and a genuinely useful replacement | Merge their useful content; redirect each old page to that consolidated destination |
| **Retire** | The page is obsolete and has no relevant replacement | Return a real `404` or `410`, remove internal links and sitemap entries |
| **Keep** | The URL remains valid and does not need to change | Preserve it; do not create a redirect just to make the migration look complete |

A sample mapping:

| Old URL | New URL | Decision | Check |
|---|---|---|---|
| `/en/products/colour.html` | `/gb/en/products/colour/` | Migrate | Content, canonical and locale match |
| `/en/products/colour-old.html` | `/gb/en/products/colour/` | Consolidate | Confirm the new page covers the old product |
| `/campaign/2019/expired-offer.html` | — | Retire | No live offer or relevant successor; return 404/410 |

This is a mapping example, not a recommendation to redirect every old URL. Google warns against sending many unrelated old pages to one destination such as the new home page: users get the wrong content, and search engines may treat the destination as a soft 404.

Prioritise the URLs that have recent search demand, conversions, valuable backlinks, or a continuing business purpose. But do not let traffic alone decide: a low-traffic legal or support page may still be necessary.

The [redirect map builder]({{ '/tools/aem-redirect-map-builder/' | relative_url }}) can identify duplicate destinations, chains and loops and produce redirect rules for Apache/Dispatcher or Edge Delivery Services. It checks the mapping mechanics; a content owner still has to decide whether the destination is relevant.

## Phase 4: preserve signals on the new site

The new page should be ready before the old URL starts redirecting to it. Review these elements as one release:

- **Content and intent:** the destination answers the same user need, with the right language, market, products and legal details.
- **HTTP status:** permanent moves use a server-side `301` or `308` where possible. Temporary redirects are for genuinely temporary changes.
- **Redirect destination:** the old URL goes directly to its final destination. Avoid chains; Google advises keeping any unavoidable chain short and ideally at three hops or fewer.
- **Canonical:** the new page's canonical points to the intended new URL, not the old site, a staging host or a different locale.
- **Robots controls:** remove any launch-only `noindex` or crawl block on production, while retaining deliberate controls for private or duplicate content.
- **Internal links:** update navigation, body links, hreflang, structured data and feed references so they point directly to the new URLs.
- **Sitemap:** include only new canonical, indexable URLs that return successfully; submit the new sitemap after launch.
- **Assets and downloads:** redirect important PDFs, images and other files if they have external links or search visibility.
- **Language and region:** keep hreflang clusters reciprocal and ensure each market points to its own correct canonical URL.

For a domain or subdomain move, verify the old and new properties in Search Console and submit the Change of Address request for the old site. Google says this tool is for moves between domains or subdomains; it is not needed for HTTP-to-HTTPS, www/non-www or path changes on the same host.

Use the [web page comparison tool]({{ '/tools/web-page-comparison/' | relative_url }}) to compare source and destination content, headings, links and metadata on representative templates. Use the [sitemap validator]({{ '/tools/sitemap-validator/' | relative_url }}) to check the published sitemap and hreflang. These tools help find defects; they do not replace a crawl of the full URL register or a human check of important pages.

## Phase 5: rehearse before cutover

Run the mapping and deployment process against a production-like host while the old site is still available. A good rehearsal uses the actual redirect rules, not a spreadsheet preview.

For every mapped URL, test:

1. The old URL returns the planned status.
2. It reaches the final destination in one hop whenever possible.
3. The destination returns `200`, is indexable and has the expected canonical.
4. The destination has the intended content and working assets.
5. Locale, query-string and trailing-slash behavior is intentional.
6. Unmapped URLs do not silently fall through to an irrelevant home page.
7. Important internal links and sitemap URLs point to the new site.

Include negative cases: a retired page, a missing destination, a redirect loop, a chain, an old URL with a query string, and a page whose new path is not a direct string replacement. Keep the results as release evidence.

For AEM, test the exact host and configuration that will serve traffic. Redirects may live in the CDN, Dispatcher or EDS redirect configuration, and the same rule can behave differently depending on where it runs. The [AEM go-live checklist]({{ '/blog/2026/11/aem-go-live-checklist/' | relative_url }}) covers the final cutover controls; this rehearsal is the earlier SEO-specific proof that the URL map works.

## Cutover: make the new destination authoritative

At launch:

1. Deploy the final redirects and new content.
2. Confirm key old URLs resolve to the intended final page.
3. Check the production canonical, robots directives, hreflang and structured data.
4. Publish and submit the new sitemap.
5. If the domain or subdomain changed, submit the Search Console Change of Address request.
6. Test top landing pages, top backlinks, conversions and important journeys from a clean browser.
7. Keep the old site and domain available for the redirects and for diagnosing unexpected requests.

Do not panic if Search Console still reports old URLs as redirected or the new sitemap has few indexed pages immediately after launch. Google describes a site move as a process where old URLs are recrawled and new URLs are discovered over time. Watch the direction of change and investigate concrete errors rather than treating every warning as a failed migration.

## Day 1 to day 90: monitor cohorts, not just totals

### Days 1–7: catch mechanical failures

Check server and CDN logs, top old URLs, 404/5xx responses, redirect destinations, canonical tags, robots directives, sitemap fetches, analytics events and conversion journeys. Compare a sample of high-value pages with the register. Fix broken URLs and blocked content before tuning rankings.

### Days 8–30: watch discovery and indexing

Compare old and new URL groups in Search Console: clicks and impressions on the old URLs should generally decline as the new URLs are crawled and become eligible to appear. Review redirect reports and sitemap processing, but remember that indexing is not instantaneous and traffic changes can have other causes.

Investigate patterns: a whole template losing impressions suggests a shared canonical, rendering or indexability issue; a small group of pages may indicate a bad mapping or missing content. Segment by country, device, page type and query where the data supports it.

### Days 31–90: repair and consolidate

Update internal links that still point through redirects. Ask important linking sites to update high-value backlinks where practical. Find old URLs still receiving requests and decide whether each needs a better destination, a retained redirect or a deliberate retirement response. Recheck performance against the same baseline windows and annotate other changes such as seasonality, campaigns or algorithm updates.

Google recommends keeping redirects for as long as possible, generally at least one year, so that it can recrawl old URLs and transfer signals. For users, keeping them indefinitely may be useful; also update your own links and the highest-value external links to avoid unnecessary hops.

Use a simple weekly report:

| Signal | What to look for | First response |
|---|---|---|
| Old URLs with traffic or requests | Important URLs without a valid redirect | Add or correct a relevant mapping |
| New URLs with impressions but weak clicks | Snippet, intent or content mismatch | Review title, description and page usefulness |
| New URLs not indexed | `noindex`, robots block, canonical conflict, error or weak discovery | Check the rendered response and internal links |
| 404/5xx rate | Spikes by template or path | Fix routing or restore the intended destination |
| Organic conversions | Change by landing page and market | Confirm analytics and consent first, then inspect content and intent |

There is no universal "traffic recovered by day X" threshold. Google says site moves can take time; the responsible response is to diagnose the affected URL cohort and repair verified issues.

## Common migration mistakes

- **Using only the sitemap as the source list.** It omits unlinked pages, old URLs with backlinks and pages requested from bookmarks.
- **Replacing the old site with a single redirect to the homepage.** This discards relevance and can look like a soft 404.
- **Treating a redirect spreadsheet as QA.** Only a request against the deployed configuration proves the result.
- **Leaving staging canonicals or `noindex` on production.** Check actual public responses after the release.
- **Changing URL, content, templates and analytics at once without annotations.** The more changes bundled together, the harder it is to identify the cause of a loss.
- **Removing redirects after launch week.** Google recommends keeping them generally for at least a year; users and external links may need them longer.
- **Calling every fluctuation a migration failure.** Compare the same season, query and page group, and verify measurement before attributing cause.

## For AEM teams

Make the URL register a shared artifact between SEO, content, platform and analytics owners. The platform team owns where redirects execute; SEO owns the destination logic and canonical/hreflang rules; content owners confirm that each target preserves the page's purpose; analytics owns the measurement baseline.

For an AEM 6.5 to AEMaaCS move, pair this plan with the [migration playbook]({{ '/blog/2026/11/aem-on-premise-and-managed-services-to-aem-as-a-cloud-service-migration/' | relative_url }}). For the final two-week cutover, use the [go-live checklist]({{ '/blog/2026/11/aem-go-live-checklist/' | relative_url }}). Run the [redirect map builder]({{ '/tools/aem-redirect-map-builder/' | relative_url }}), [page comparison tool]({{ '/tools/web-page-comparison/' | relative_url }}) and [sitemap validator]({{ '/tools/sitemap-validator/' | relative_url }}) on real migration outputs.

{% assign schema_post = site.posts | where: 'url', '/blog/2027/02/schema-markup-aem-eds-at-scale/' | first %}
{% if schema_post %}For the template-level implementation, see [structured data on AEM and EDS at scale]({{ schema_post.url | relative_url }}).{% endif %}

{% assign strangler_post = site.posts | where: 'url', '/blog/2027/03/incremental-aem-migration-strangler-canary/' | first %}
{% if strangler_post %}For phased routing and rollback, see [incremental AEM migration]({{ strangler_post.url | relative_url }}).{% endif %}

## Closing thought

The best migration plan is not the one that claims no ranking will move. It is the one that knows which URLs and outcomes matter, preserves the relevant destinations, catches technical mistakes quickly, and keeps enough evidence to learn from the first 90 days.

### References

- [Site moves and migrations](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes) (Google Search Central)
- [Redirects and Google Search](https://developers.google.com/search/docs/crawling-indexing/301-redirects) (Google Search Central)
- [Build and submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) (Google Search Central)
- [Consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) (Google Search Central)
