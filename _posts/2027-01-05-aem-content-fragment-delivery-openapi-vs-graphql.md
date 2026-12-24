---
layout: post
title: "OpenAPI delivery or GraphQL for AEM Content Fragments: which headless API to use in 2027"
seo_title: "AEM Content Fragments: OpenAPI Delivery vs GraphQL (2027)"
description: "Choosing between GraphQL persisted queries and the Content Fragment Delivery OpenAPI in AEM as a Cloud Service: caching, limits, auth, payload control and migration."
ai_summary: "AEM as a Cloud Service now offers two supported ways to deliver Content Fragments as JSON to headless clients: the AEM GraphQL API, normally used through persisted queries over GET, and the Content Fragment Delivery API described by an OpenAPI specification. Adobe has deprecated Content Fragment support in the Assets HTTP API in favour of the OpenAPI delivery API, but has not deprecated GraphQL. GraphQL lets the client choose fields and filter, sort and page on the server, and persisted queries have configurable cache TTLs, with publish defaults of 60 seconds in the browser and 7200 seconds at the CDN. The OpenAPI delivery API fetches fragments by ID or path, hydrates references through the references, depth and hydrated parameters, uses fixed cache headers of 300 seconds in the browser and 3600 seconds at the CDN, needs no authentication on the publish bucket, is limited to 200 requests per second per environment and is enabled through an Adobe support ticket. The post compares both on payload control, querying, caching, security, rate limits, governance and migration, and gives a decision framework, a contract-testing approach and the questions Adobe should answer in writing."
date: 2027-01-05 10:00:00 +0530
last_reviewed: 2026-12-24
category: integration
image: /assets/img/og/aem-content-fragment-delivery-openapi-vs-graphql.png
tags: [AEM Headless, Content Fragments, GraphQL, OpenAPI, Persisted Queries, Caching, AEM as a Cloud Service]
---

For years the headless answer in AEM was short: use GraphQL, and persist your queries. Adobe now documents a second supported way to deliver Content Fragments as JSON, the Content Fragment Delivery API, which is described by an OpenAPI specification and fetches a fragment by ID or path. A team starting a headless project in 2027 therefore has a real choice.

This post compares the two on the things that decide the choice in practice: payload control, querying, caching, security, limits, governance and migration. It uses Adobe's documentation and the published OpenAPI definition, as of 30 November 2026. I have not benchmarked the two against each other, so I make no performance claims beyond what Adobe documents.

If you have not met persisted queries yet, start with the [GraphQL and persisted queries lesson]({{ '/learn/aem/graphql-persisted-queries/' | relative_url }}). If you are still deciding whether to go headless at all, read [composable, headless or traditional AEM]({{ '/blog/2026/11/composable-headless-or-traditional-aem-decision-framework/' | relative_url }}) first.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Both are supported, and neither replaces the other.** Adobe's overview calls the choice "a decision for the developers" and says AEM supports both.
- **What is deprecated is a third API.** Content Fragment support in the Assets HTTP API is deprecated and replaced by the OpenAPI delivery API plus the Content Fragments and Content Fragment Models management OpenAPIs. GraphQL is not deprecated.
- **GraphQL wins on shaping and querying.** The client picks the fields, and filtering, sorting and paging happen on the server.
- **OpenAPI wins on simplicity and predictability.** Fetch by ID or path, optionally hydrate references, and get fixed CDN-friendly cache headers.
- **Caching differs in a way that matters.** Persisted queries have configurable TTLs (publish defaults 60 s browser, 7200 s CDN). The OpenAPI delivery responses use fixed values (300 s browser, 3600 s CDN) that cannot be configured.
- **Check the enablement and limits.** The OpenAPI delivery API is enabled for an environment through an Adobe support ticket, and Adobe documents 200 requests per second per environment with 429 responses beyond that.
- **My default:** GraphQL persisted queries for lists, filtered views and tailored payloads. The OpenAPI delivery API for simple fetch-by-identifier cases and for teams that prefer REST. Hide whichever you pick behind one client module so you can change.

## Why there are two

Adobe's overview page lists the options and says what each is for.

| API | What it is for | Style |
|---|---|---|
| **Content Fragment Delivery with OpenAPI** | JSON responses for delivering structured content from Content Fragments, using the fragment path or ID as the endpoint, optimised for delivery including CDN integration | REST |
| **AEM GraphQL API for Content Fragment delivery** | Schema-based delivery, where the schema is represented by Content Fragment Models | GraphQL |
| **Content Fragments and Content Fragment Models OpenAPIs** | Structured content **management**. Adobe notes their GET operations are not optimised for delivery | REST |

The last row is the one teams trip over. The management APIs exist for authoring workflows and automation. Do not point a public front end at them.

Adobe's own summary of the trade-off is balanced. For REST it lists simplicity, familiarity, a broad tooling landscape, flexibility (you can GET any resource) and the fact that JSON responses to GET requests are inherently cacheable. For GraphQL it lists focus (ask for exactly what you need), a single endpoint and rapid prototyping, and it adds that GraphQL POST requests are not cacheable unless you make them so, for example with persisted queries.

![Two columns comparing GraphQL persisted queries and the OpenAPI Content Fragment Delivery API, with a footer listing the practices that apply to both]({{ '/assets/img/blog/aem-content-fragment-delivery-openapi-vs-graphql/01-delivery-options.svg' | relative_url }}){: width="1200" height="430" loading="lazy" decoding="async"}

## How each one works

### GraphQL with persisted queries

You model content with Content Fragment Models, and AEM generates a GraphQL schema from them. The schema is regenerated whenever a model is created, updated or deleted. A client writes a query, persists it under a name, and then calls it with GET as `/graphql/execute.json/<config>/<query>`. Because it is a GET, the response can be cached at the Dispatcher and the CDN.

Adobe's documentation recommends persisted queries on publish instances because they are cached and managed centrally in AEM. Direct and POST queries are blocked at the Dispatcher by default because they cannot be cached.

Query variables go on the URL after semicolons and need careful encoding. My [persisted query URL encoder]({{ '/tools/persisted-query-encoder/' | relative_url }}) builds and checks those URLs.

### The OpenAPI delivery API

The specification describes endpoints under `/adobe/contentFragments` on the publish or preview host. The operations I would expect a front end to use:

- **List** fragments, optionally starting from a `path`, with a `limit` that cannot exceed 50 and a `cursor` for the next page.
- **Get a fragment** by identifier, which can be a UUID or a Base64URL-encoded path, or **by path** with a `byPath` operation.
- **Control references** with `references` (none, direct, direct-hydrated, all, all-hydrated), or with `depth` and `hydrated`. Hydrated references embed the referenced fragment's content. The default maximum depth is 10.
- **Get variations** of a fragment and their references.
- **Get a model**, and its **JSON Schema** to validate fragment fields.
- **Conditional requests** with `ETag` and `If-None-Match`, which return 304 when nothing has changed.

Adobe describes it as the successor to Content Fragment support in the Assets HTTP API and as an HTTP REST alternative to GraphQL for Content Fragments.

## Side by side

| Question | GraphQL persisted queries | OpenAPI delivery |
|---|---|---|
| Who decides the payload shape? | The query author, field by field | The API. You choose references and depth, not fields |
| Filtering and sorting | Server side, in the query | The list operation filters by `path` only. Filtering beyond that happens in your client |
| Paging | `offset` and `limit` on list queries. `first` and `after` on paginated queries (default 50, maximum 100) | `limit` (maximum 50) and `cursor` |
| Related content | Query the references you need in one request | `references`, `depth` and `hydrated` parameters on a fragment |
| Browser cache | Configurable. Publish default max-age 60 s | Fixed. max-age 300 s |
| CDN cache | Configurable. Publish default s-maxage 7200 s | Fixed. s-maxage 3600 s |
| Stale handling | stale-while-revalidate and stale-if-error, default 86400 s each on publish | stale-while-revalidate 3600 s, and stale content on error for 86400 s (Adobe writes "stale-on-error") |
| Conditional requests | Standard HTTP caching on the GET | `ETag` and `If-None-Match` documented, 304 responses |
| Authentication on publish | Per your CDN and Dispatcher setup. Remote queries have their own documented authentication | The publish bucket needs no authentication. An AEM CDN edge key can restrict access |
| Repository ACLs | Not covered in the pages I read | "Authorization based on the repository-specific ACLs is currently not supported" |
| Rate limit | I found no documented per-environment limit in the pages I read | Up to 200 requests per second per environment, then 429 with a Retry-After header |
| CORS | CORS filter and Referrer filter configuration for external sites | Allowed origins set in the Dispatcher configuration for GraphQL are not used by this API |
| Query limits | Default query limits: 1M characters, 15,000 tokens, 200,000 whitespace tokens | Not applicable |
| Enablement | No support ticket mentioned in the pages I read | Enabled through an Adobe support ticket, per the current documentation |
| Preview content | Author or preview setups | Preview tier with IP allow list and a preview URL |

Two rows deserve a longer comment.

### Caching is a design input, not an afterthought

With persisted queries you can set TTLs per query by PUT or POST to the persist endpoint with `cache-control` and `surrogate-control` settings, or globally with OSGi and Cloud Manager variables on publish. The defaults on publish are 60 s for the browser and 7200 s at the CDN, with 86400 s for stale-while-revalidate and stale-if-error. My [cache headers tab]({{ '/tools/persisted-query-encoder/' | relative_url }}) builds the request body for you.

With the OpenAPI delivery API, Adobe states the caching headers are predefined and cannot be configured: 5 minutes in the browser, one hour on the CDN, stale content while revalidating for up to an hour, and stale content on error for up to a day.

Why it matters: if one content type must update within a minute and another can wait two hours, GraphQL lets you set that per query. With the OpenAPI delivery API you get the same fixed behaviour for every fragment, so a news ticker and a terms page share a TTL. If that is acceptable, the fixed cache is one less thing to tune. If it is not, you need GraphQL or another way to invalidate.

For how the CDN and Dispatcher layers interact, see [Dispatcher on AEM as a Cloud Service]({{ '/blog/2026/11/dispatcher-on-aem-as-a-cloud-service-caching-and-invalidation/' | relative_url }}) and [CDN configuration with cdn.yaml]({{ '/blog/2026/11/aem-cloud-service-cdn-yaml-headers-proxy-redirects/' | relative_url }}).

### Payload shaping saves bytes, and it also creates contracts

GraphQL's field selection means a mobile client that needs a title and an image does not download a long body. Adobe cites this as the main benefit: no over-delivery.

The cost is that every query is a contract between the front end and the content model. Adobe's overview mentions that REST avoids "organizational questions of who owns the queries and who owns the app". That is a fair point. In a GraphQL setup you need an owner for persisted queries, a naming and versioning rule, and a review step when models change.

With the OpenAPI delivery API the shape is the fragment, plus whatever references you choose to hydrate. Clients filter and pick what they need after download. That is simpler to govern and heavier on the wire for large fragments.

## Governance and change

Whichever API you use, model changes ripple. Some practical rules:

1. **Treat models as an API.** Add fields freely. Rename or remove them only through a deprecation period.
2. **Name persisted queries by contract, not by page.** `articles-listing-v1` beats `homepage-query`.
3. **Publish dependencies together.** Adobe notes that if a model used inside a composite field is not published, the OpenAPI delivery API skips that composite content and logs a warning. Make your publish pipelines include every model referenced.

Composite fields are new. The 2026.12.0 release notes list the Composite data type for Content Fragments as a Sites prerelease feature, so check its status in Adobe's documentation before you build a production model on it.
4. **Use the JSON Schema endpoint** (OpenAPI) or schema introspection (GraphQL) in tests to catch breaking changes before release.
5. **Keep a client module.** One file in the front end that knows how to fetch an article, whatever the API underneath. It is the cheapest insurance you can buy.

## A decision framework

Score each question for your project. The side with more answers usually wins. Ties go to the team's existing skills.

| If this is true | It points to |
|---|---|
| You need server-side filtering and sorting across many fragments | GraphQL |
| One screen needs data from several models in one request | GraphQL |
| Mobile or low-bandwidth clients need small payloads | GraphQL |
| Different content types need different cache lifetimes | GraphQL |
| The consumer fetches known fragments by ID or path | OpenAPI delivery |
| The team knows REST better than GraphQL and wants less query governance | OpenAPI delivery |
| You want conditional requests with ETags out of the box | OpenAPI delivery |
| Third parties will read published content with simple tooling | OpenAPI delivery (check the 200 requests per second limit first) |
| The API must be enabled without a support ticket today | GraphQL |
| You already have a large persisted query estate in production | GraphQL, unless there is a reason to move |

If you are building on [Edge Delivery Services]({{ '/blog/2026/11/aem-edge-delivery-services-vs-traditional-aemaacs/' | relative_url }}) with structured content, this choice may arise only for the parts that use Content Fragments, so check whether the whole site really needs either.

## Migrating between them

Moving an existing GraphQL front end to the OpenAPI delivery API, or the other way round, is mostly a client change, but plan for:

- **Identifiers.** GraphQL queries often use paths. The OpenAPI delivery API accepts UUIDs and Base64URL-encoded paths, and has a by-path operation.
- **References.** A GraphQL query that traverses three levels becomes a fragment request with `depth` and `hydrated`, or several requests. Count the extra round trips.
- **Filtering.** Server-side filters have no equivalent in the list operation beyond `path`. Move that logic into the client, a back-end for front-end layer, or keep GraphQL for those screens.
- **Caching.** Re-test freshness. A fixed 1 hour CDN TTL is different from a tuned persisted query TTL.
- **Errors and limits.** Handle 429 with exponential backoff and the Retry-After header for the OpenAPI delivery API, as Adobe asks.
- **Contract tests.** Record responses for your top ten requests on the old API and assert equivalent content on the new one.

You can run both side by side behind your client module and move one screen at a time.

## Using both

It is legitimate to use both in one project. A common split I would consider: GraphQL persisted queries for listing and search pages, and the OpenAPI delivery API for detail pages by ID. The price is two sets of caching behaviours and two kinds of error handling, so only do it if the benefits are clear.

## Mistakes I see

- **Pointing a front end at a management API.** Those endpoints are not optimised for delivery.
- **Using POST GraphQL in production.** It cannot be cached and the Dispatcher blocks it by default.
- **Not encoding persisted query variables.** Semicolons, equals signs and slashes need care. Use the encoder.
- **Assuming the OpenAPI delivery API is available everywhere.** Check enablement for each environment.
- **Ignoring rate limits and 429s.** Build retry with backoff from day one.
- **Letting every team write their own queries.** Assign ownership and review.
- **Not testing model changes.** A renamed field is a production incident.

## Questions to ask Adobe

1. Is the OpenAPI delivery API generally available for our environments, and is the support-ticket enablement step still required?
2. Is the 200 requests per second limit per environment fixed, and does it apply to CDN hits or only to requests that reach AEM?
3. Are there plans to make its cache headers configurable?
4. Is there a documented rate limit for persisted query traffic that reaches AEM Publish?
5. What is the roadmap for filtering and field selection in the OpenAPI delivery API?
6. Is Content Fragment support in the Assets HTTP API removed on a date, and when?

## For AEM teams

Pick the API for each use case, not for the whole organisation. Put a client module in front of whichever you choose, record contract tests on your most important requests, and agree who owns persisted queries. If you are starting today, begin with GraphQL persisted queries if your screens need filtering or tailored payloads, and with the OpenAPI delivery API if they mostly fetch known fragments and your team prefers REST.

## Closing thought

The existence of two supported delivery APIs is a sign that headless AEM has matured. It also means "just use GraphQL" is no longer the whole answer. Make the decision from your screens, your cache requirements and your team's skills, write down what would make you change it, and keep the switching cost low.

If you are designing a headless AEM delivery layer and want an independent review, [get in touch](/contact/).

### References

- [AEM APIs for structured content delivery and management](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/apis-headless-and-content-fragments) (Adobe Experience League)
- [AEM Content Fragment Delivery with OpenAPI](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/aem-content-fragment-delivery-with-openapi) (Adobe Experience League)
- [AEM Content Fragment Delivery with OpenAPI: API reference](https://developer.adobe.com/experience-cloud/experience-manager-apis/api/stable/contentfragments/delivery/) (Adobe Developer)
- [Persisted queries](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/graphql-api/persisted-queries) (Adobe Experience League)
- [AEM GraphQL API for use with Content Fragments](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/graphql-api/content-fragments) (Adobe Experience League)
- [GraphQL Cursor Connections Specification](https://relay.dev/graphql/connections.htm) (Relay)
- [RFC 5861: HTTP Cache-Control Extensions for Stale Content](https://www.rfc-editor.org/rfc/rfc5861) (IETF)
- [RFC 9110: HTTP Semantics, If-None-Match](https://www.rfc-editor.org/rfc/rfc9110.html#name-if-none-match) (IETF)
