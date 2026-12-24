---
layout: post
title: "Search on AEM: Oak, the EDS query index or a dedicated search service?"
seo_title: "AEM Site Search Options: Oak, EDS and Search Services"
description: "Choose an AEM site-search architecture using relevance, indexing, permissions, freshness and operating cost."
ai_summary: "AEM site search can use repository queries backed by Oak indexes, an Edge Delivery Services query index for published content (with the Block Collection Search block as the client-side baseline), or a separately operated search service. The right choice depends on relevance, data sources, scale, permissions, freshness and operational ownership; index synchronization and access control need explicit design."
date: 2027-03-02 10:00:00 +0530
last_reviewed: 2026-12-24
category: integration
image: /assets/img/og/aem-site-search-options.png
tags: [AEM, Edge Delivery Services, Search, Oak, Architecture]
---

An index that makes a JCR query fast is not automatically a good site-search experience. Visitors expect useful ranking, filters and current results; operators need an indexing pipeline they can repair and a way to prevent private content appearing in results.

The [Oak query guide]({{ '/blog/2026/11/jcr-queries-oak-indexes-aem-performance/' | relative_url }}) explains repository indexing. Here the decision is broader: what should power a visitor-facing search, and who will run it?

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Start with the search journey:** content sources, audience, freshness, languages, ranking and facets.
- **Oak supports repository queries**, but a fast query alone does not provide relevance tuning or a complete search product.
- **The EDS query index exposes indexed page data as JSON.** It can suit a bounded published catalogue; measure payload size and browser filtering cost.
- **A dedicated search service can add capabilities**, but creates ingestion, security, cost and operational responsibilities.
- **Permissions and deletion are first-class requirements.** Do not assume a copied index inherits source ACLs.
- **Evaluate AI answers separately from retrieval.** Semantic matching and generated answers have different failure modes.

![Search choices: source content feeds a repository query, EDS index or dedicated search service; the team evaluates relevance, access and freshness.]({{ '/assets/img/blog/aem-site-search-options/01-search-choices.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Choose by the job, not the product name

| Option | Useful when | What to verify |
|---|---|---|
| AEM repository query backed by Oak | A bounded search needs repository content and the team can operate and measure the query | Query plan, indexing, access control, load and visitor-facing relevance |
| EDS query index | Published pages or fragments provide a manageable public list or filter | Indexed fields, payload size, freshness, browser cost and exposure of every field |
| Dedicated search service such as Algolia, Elasticsearch or Coveo | Search spans sources or needs capabilities such as advanced relevance, facets or analytics | Actual product features, ingestion, entitlements, data access, costs and operational ownership |

These are architectural categories, not a feature-by-feature claim about all versions or plans. A proof of concept should use the actual content, permissions and representative traffic.

Adobe's [Cloud Service indexing documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/operations/indexing) says customers manage supported Lucene index definitions; some indexes may execute internally on another implementation. Do not equate that managed internal detail with owning a separately configured Elasticsearch search service.

Adobe's [EDS indexing guide](https://www.aem.live/developer/indexing) describes a JSON query index of published content; its default path is `/query-index.json`, though it can be configured. Public index fields should be treated as public data. A browser-side filter does not enforce authorization. The index is also paged: Adobe's [spreadsheets and JSON documentation](https://www.aem.live/developer/spreadsheets) says a request without a `limit` returns at most 1,000 rows, so a client that fetches `/query-index.json` once silently misses everything past that on a large site. Use `offset` and `limit` and read `total`.

For a client-side baseline, start with the **Search** block in Adobe's [Block Collection](https://www.aem.live/developer/block-collection). It lets visitors find site content by entering a search term, and it reads the site's `/query-index.json` unless you give it another source. Its source code (December 2026) fetches that URL as one request, so it inherits the 1,000-row default unless you change it. It suits a modest site with a public index. Reach for a dedicated service when you need the relevance, facets, permissions or scale it cannot give.

## Design the search contract

Write down the content types, source systems, languages, expected changes and who is allowed to see each result. Then define relevance with real queries: exact titles, synonyms, misspellings, product identifiers and ambiguous terms. Agree which facets matter and whether they reflect permissions. Record freshness from source publication through index update and result visibility, not merely the time a job was queued.

For private results, apply authorization before exposing results, counts, suggestions or snippets. A public index or client-side hiding is not a security boundary. Test anonymous users and distinct roles, including deletions, permission changes and cached responses. If the chosen service cannot enforce the required policy, do not put protected content into it.

## Build and operate the indexing pipeline

A dedicated index is another representation of the source, not a second source of truth. Give each document a stable identifier and source version where available. Define create, update, unpublish and delete behavior; use repeatable writes and safe retries. Events can reduce latency, but duplicate, late or missed notifications still need reconciliation. The [event-driven integration guide]({{ '/blog/2027/01/event-driven-aem-adobe-io-events-idempotency/' | relative_url }}) covers these failure cases.

Monitor time from source change to searchable result, failed indexing jobs, backlog age and mismatches between source and index. Set recovery objectives with the content owner; do not assume a full reindex is quick enough to be the only repair plan.

For an illustrative cost conversation, 50,000 searches per day with 20% including one extra refinement yields **60,000 search requests per day** before retries, suggestions and indexing. This is arithmetic, not a vendor bill: pricing units, caching, peak traffic and feature entitlements vary. Obtain a quote and measure a representative workload.

## Relevance and AI need separate tests

Build a small, anonymized evaluation set with expected useful results and difficult queries. Have content owners judge relevance; measure no-result rate, reformulation and latency alongside task success. Do not interpret clicks alone as proof that results are good, and avoid logging sensitive queries unnecessarily.

Semantic retrieval can find conceptually related content; generated answers add another step that can misstate or omit evidence. Test citations, freshness, access controls and failure behavior independently. Adobe's [Content AI Search documentation](https://experienceleague.adobe.com/en/docs/experience-manager-content-ai/using/site-search) describes distinct semantic and generative experiences and warns that certain searchable sources do not enforce Oak ACLs. Check the exact source and permissions before enabling any feature.

## Common mistakes

- **Choosing on query speed alone.** A fast irrelevant result is still a failed search.
- **Publishing confidential metadata in a public JSON index.** Inspect the output, not just the page UI.
- **Ignoring deletes and permission changes.** Stale snippets can expose information after the source changes.
- **Assuming an event is a complete audit trail.** Reconcile against an authoritative source.
- **Adding generated answers without evaluation.** Retrieval quality, grounding and access are separate checks.

Use the [Oak index generator]({{ '/tools/oak-index-generator/' | relative_url }}) to draft repository index definitions, then validate query plans and deployment behavior; it is not a search-service selector. For the larger integration landscape, see [integrating AEM with other systems]({{ '/blog/2026/12/integrating-aem-app-builder-io-events-api-mesh-edge-functions/' | relative_url }}). If you are assessing site search, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [Content Search and Indexing](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/operations/indexing) (Adobe Experience League)
- [Indexing](https://www.aem.live/developer/indexing) (Adobe Edge Delivery Services)
- [Spreadsheets and JSON](https://www.aem.live/developer/spreadsheets) (Adobe Edge Delivery Services)
- [Block Collection](https://www.aem.live/developer/block-collection) (Adobe Edge Delivery Services)
- [Get Started with AEM Content AI Search](https://experienceleague.adobe.com/en/docs/experience-manager-content-ai/using/site-search) (Adobe Experience League)
- [AEM Eventing overview](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/overview) (Adobe Experience League)
