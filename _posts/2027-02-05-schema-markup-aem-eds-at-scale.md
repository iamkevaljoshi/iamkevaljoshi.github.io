---
layout: post
title: "Structured data on AEM and EDS at scale: one JSON-LD pattern for every template"
seo_title: "Schema Markup on AEM and EDS at Scale"
description: "Design a maintainable JSON-LD pipeline for AEM and Edge Delivery Services with content ownership, template mappings and validation."
ai_summary: "A scalable AEM and Edge Delivery Services structured-data design maps trusted page content to a small set of template-specific Schema.org types, serializes JSON-LD safely, validates representative rendered pages and monitors changes. Structured data must reflect visible content and does not guarantee a rich result."
date: 2027-02-05 10:00:00 +0530
category: seo-ai-search
tags: [AEM, Edge Delivery Services, SEO, Structured Data, JSON-LD, Schema.org]
---

The hard part of structured data is not adding a `<script>` tag to one page. It is keeping thousands of pages accurate when templates, authors, product data and publishing workflows change.

The [agent-ready site guide]({{ '/blog/2026/11/agent-ready-aem-site-structured-content-nlweb-webmcp/' | relative_url }}) explains why structured content matters. This article is about the implementation contract: what to map, where to render it and how to keep the markup aligned with the page.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Choose types per page purpose**, not a generic schema pasted onto every template.
- **Use the same authoritative fields for visible content and JSON-LD.** Missing data should stay missing, not become invented defaults.
- **Treat rendering and serialization as platform code.** Safely serialize author-provided text and validate the resulting HTML.
- **Test representative pages and variations in CI**, then inspect published pages and search reporting.
- **Rich-result eligibility is not a guarantee of display.** Google requires accurate, visible and policy-compliant content.

![Structured data pipeline: governed content maps through a template-specific renderer into visible HTML and JSON-LD, with validation and production monitoring.]({{ '/assets/img/blog/schema-markup-aem-eds-at-scale/01-structured-data-flow.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Design the content contract first

Agree on the page types, canonical URL, responsible content owner and the fields needed for each type. Then map each structured property to a source that is also represented on the rendered page. A Content Fragment, page property, product service or EDS document can supply data; the ownership and publication contract matter more than the storage location.

| Page purpose | Illustrative Schema.org type | Source and validation decisions |
|---|---|---|
| Editorial article | `Article` or an appropriate subtype | Headline, author and dates must agree with the visible page |
| Product detail | `Product` | Identify the owner of product identity, availability and price; do not emit stale or hidden offers |
| Event detail | `Event` | Define who maintains date, location and cancellation status |
| Navigation hierarchy | `BreadcrumbList` | Generate from the actual page hierarchy and canonical URLs |
| Organisation identity | `Organization` | Share a governed identity rather than inventing a new organisation on every page |

These are modelling examples, not a promise that every type or property is eligible for a Google feature. Check the current feature-specific requirements. Google's [structured data policies](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) require markup to represent the page and warn against marking up content invisible to readers.

## One pipeline, several template mappings

The reusable pattern is **content → mapping → serialization → validation**, not one enormous schema for every URL. A page chooses the mapping appropriate to its purpose; a shared renderer handles common escaping, URLs and output. Agree how multiple entities relate, which component owns each entity, and how duplicate markup is prevented.

For AEM Sites, the mapping can draw from page properties or structured content referenced by a component. For EDS, it can read governed metadata or other published page data. These are architectural options, not a claim that either platform automatically generates every schema. In both cases the rendering path should use the same published version that supplies the page, or explicitly handle stale data and publication timing.

Prefer output available in the initial HTML when your delivery architecture supports it. If JavaScript generates the markup, test the actual rendered page and crawler path: Google documents [JavaScript-generated structured data](https://developers.google.com/search/docs/appearance/structured-data/generate-structured-data-with-javascript), but another consumer may behave differently. Do not rely on a client-only call to a protected API to supply public markup.

## Serialize safely

Never assemble JSON with string concatenation around author-provided values. Use a standard JSON serializer, then apply the output encoding appropriate to an HTML script context. In particular, prevent author text containing `</script>` from ending the script element—for example, by escaping `<` as `\u003c` in the serialized output. Validate the resulting JSON, and use the framework's safe output APIs rather than disabling escaping indiscriminately.

An illustrative field mapping might use a visible title, a canonical URL, an author name and a published date for an article. If the title is absent, fail validation or omit the affected entity according to an agreed rule; do not insert a plausible but false title. Normalize dates and URLs using the correct locale and timezone, and keep preview hostnames out of public canonical data.

## Make validation part of delivery

Start with a matrix of real template and content variants, not just one happy-path page:

| Case | Expected check |
|---|---|
| Complete article | JSON parses; type, canonical URL and visible fields match |
| Missing author or date | Defined omission or validation error; no invented value |
| Quotation marks and `</script>` in text | HTML stays intact and JSON parses to the intended value |
| Localized page | Language, canonical URL and displayed content agree |
| Multiple components | No contradictory duplicate entities |
| Update or unpublish | Rendered markup changes or disappears with the visible page |

For a worked capacity example, 4 templates × 3 representative variants give **12 pages** for an initial regression suite. That is a starting sample, not proof that every page is correct. Add variants when incidents reveal new cases.

Use schema and feature-specific checks in CI where practical, and inspect raw and rendered HTML on a deployed environment. Google's Rich Results Test is useful for supported features; it is not a complete validator for every Schema.org type. Check a sample after deployment and use Search Console reports where available. Google's policies explicitly say correct markup enables eligibility but does **not** guarantee a rich result.

The [JSON-LD generator and validator]({{ '/tools/json-ld-generator-validator/' | relative_url }}) helps prototype common shapes locally. It cannot certify the truth of a claim, complete Google eligibility or the safety of a production renderer.

## Common mistakes

- **Marking up content that is not visible.** A hidden price, author or review creates a mismatch, even if the JSON is syntactically valid.
- **Letting two components own the same entity independently.** Contradictory titles and URLs are harder to diagnose than a missing script.
- **Filling required-looking fields with guesses.** Missing data is a governance problem, not an invitation to manufacture facts.
- **Testing only source HTML when markup is generated later.** Inspect the rendered page too.
- **Treating a test pass as guaranteed search appearance.** Eligibility, indexing and display are separate decisions.
- **Ignoring unpublish and caching.** A removed offer can survive in markup if the data and page are invalidated differently.

## For AEM teams

Give each template an owner, a field contract, a set of representative test URLs and a deployment check. Start with one high-value template, prove the data and rendering path, then extend the shared pipeline to other page types. For a broader traffic-preservation process, see the [SEO migration plan]({{ '/blog/2027/01/website-migration-seo-plan-benchmark-day-90/' | relative_url }}).

If you are designing structured content and delivery at scale, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [General structured data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) (Google Search Central)
- [Generate structured data with JavaScript](https://developers.google.com/search/docs/appearance/structured-data/generate-structured-data-with-javascript) (Google Search Central)
- [Schema.org](https://schema.org/) (Schema.org)
- [Working with Content Fragments](https://experienceleague.adobe.com/en/docs/experience-manager-65/content/assets/content-fragments/content-fragments) (Adobe Experience League)
