---
layout: post
title: "AEM vs SitecoreAI (XM Cloud) vs Contentful vs Optimizely: an architect's comparison for 2027"
seo_title: "AEM vs Sitecore XM Cloud vs Contentful vs Optimizely"
description: "An architect's comparison of AEM, SitecoreAI (XM Cloud), Contentful and Optimizely CMS 13: architecture, published limits, operating model and a scoring method you can reuse."
ai_summary: "This post compares four enterprise content platforms as architectures rather than as a ranking: Adobe Experience Manager Sites (including Edge Delivery Services and Content Fragments with GraphQL), SitecoreAI with XM Cloud at its core (Experience Edge GraphQL delivery and Next.js front ends), Contentful (spaces, environments, content types and GraphQL Content API) and Optimizely CMS 13 (built on .NET 10, headless delivery through the mandatory Optimizely Graph). It uses each vendor's own documentation, as of late 2026, to compare authoring, content model, delivery, published limits and operating model, for example Sitecore Experience Edge's 80 uncached requests per second, Contentful's 50 fields per content type and 8 KB GraphQL request size, and Optimizely Graph's default 1,500 requests per 10 seconds. It then sets out a weighted scoring method, a three-year cost model structure, the questions that expose lock-in and the situations where each platform tends to fit. The author's hands-on delivery experience is with AEM, so the other three are described from documentation and should be validated with proofs of concept. The post also covers Salesforce's completion of its Contentful acquisition on 1 September 2026 and what it means for roadmap and contract questions. The conclusion is that the right platform depends on team skills, existing estate, content and channel complexity and operating capacity, and that the decision should be recorded as scored, evidenced and reversible where possible."
date: 2026-12-29 10:00:00 +0530
last_reviewed: 2026-12-24
category: architecture
image: /assets/img/og/aem-vs-sitecore-xm-cloud-vs-contentful-vs-optimizely-architect-comparison.png
tags: [Platform Selection, AEM, Sitecore, Contentful, Optimizely, Headless CMS, Architecture, DXP]
---

"AEM or something else?" arrives in my inbox in several forms. A new CMO wants to know why the platform costs what it does. A procurement team has a shortlist from an analyst report. A migration programme is asking whether to move to Cloud Service or leave. The answers differ, but the first useful step is always the same: stop comparing logos and start comparing architectures, constraints and operating models.

This is an architect's comparison of four platforms I am asked about most: Adobe Experience Manager Sites, SitecoreAI (with XM Cloud at its core), Contentful and Optimizely CMS 13. It is not a ranking. I do not think an honest ranking exists without your requirements.

One disclosure, because it matters. My delivery experience is with AEM. For the other three I have read each vendor's documentation, release notes and limits pages, and I say so where a claim comes from there. Treat my descriptions of them as a researched starting point for your own proof of concept, not as hands-on verdicts. Facts are as of 30 November 2026, except the Contentful ownership note, the analyst note and the Content Fragment composite status, which I rechecked on 24 December 2026.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **They are not four versions of one product.** AEM is a full DXP with several delivery modes. SitecoreAI is a SaaS platform whose core is XM Cloud. Contentful, now owned by Salesforce, is a headless content platform. Optimizely CMS 13 is a .NET system that now delivers through a mandatory headless layer, Optimizely Graph.
- **Compare by delivery path, not by feature list.** Every vendor can tick "headless", "multi-language" and "AI". What differs is how content gets from the editor to the visitor, and what that path costs and limits.
- **Published limits show where each platform expects you to design carefully.** Examples: 80 uncached requests per second on Sitecore Experience Edge, 50 fields per content type and an 8 KB GraphQL request on Contentful, and 1,500 requests per 10 seconds on Optimizely Graph by default.
- **Pricing is rarely public** for the enterprise tiers, so the cost model needs your own volumes and a vendor quote. I give the structure to use.
- **Skills are the biggest hidden driver.** A .NET team, a JavaScript team and an AEM team do not cost the same to staff, and none of them is free to retrain.
- **Score with weights agreed before the demos.** Then run a two-week proof of concept on your hardest content model and your hardest integration, not the vendor's sample site.

## Why a comparison needs a method

Platform selection goes wrong in a predictable way. The demo is polished, the sample site is theirs, the shortlist came from a report, and the weights appear after the scores. I have seen the same set of facts support three different "winners" depending on who wrote the weights.

A better sequence:

1. Write the requirements as **scenarios** (a market launch, a product-data change, a campaign with ten variants), not feature names.
2. Agree **weights** before you see any vendor.
3. Check **published limits** against your volumes.
4. Build a **proof of concept** on your hardest scenario.
5. Model **three-year cost**, including people.
6. Record the decision and its **exit conditions**. My post on [composable, headless or traditional AEM]({{ '/blog/2026/11/composable-headless-or-traditional-aem-decision-framework/' | relative_url }}) covers the same discipline inside AEM; this post widens it across vendors.

## The four architectures

![Comparison grid of AEM, SitecoreAI, Contentful and Optimizely CMS 13 across authoring, content model, delivery, published limits and operating model]({{ '/assets/img/blog/aem-vs-sitecore-xm-cloud-vs-contentful-vs-optimizely-architect-comparison/01-platform-grid.svg' | relative_url }}){: width="1200" height="530" loading="lazy" decoding="async"}

### Adobe Experience Manager Sites

AEM gives you more than one way to deliver the same platform. Adobe's own overview lists Edge Delivery Services (content on Adobe's edge network, authored in Universal Editor or document-based authoring), headless and API-first delivery (JSON over HTTP from AEM Publish, with content authored in the Content Fragment Editor or Universal Editor), and the traditional page-based approach. Adobe says Edge Delivery Services is recommended for new projects, while headless and traditional remain supported.

For structured content, Content Fragment Models define the shape, and the AEM GraphQL API delivers it. Models support nested content. The 2026.12.0 release notes also list a composite data type for hierarchical data in Content Fragments, which Adobe labels as prerelease at the time of writing (December 2026). For the trade-offs between modes, see [Edge Delivery Services vs traditional AEM]({{ '/blog/2026/11/aem-edge-delivery-services-vs-traditional-aemaacs/' | relative_url }}) and [Universal Editor vs document-based authoring]({{ '/blog/2026/11/universal-editor-vs-document-based-authoring/' | relative_url }}).

What it asks of you: a platform that updates continuously, code that follows the Cloud Service development guidelines, and, in the traditional mode, an engineering team comfortable with Java, OSGi and Dispatcher.

### SitecoreAI, with XM Cloud at its core

Sitecore's own documentation describes **Experience Edge** as a GraphQL service endpoint, hosted by Sitecore and distributed through a CDN, that lets you traverse the content tree, obtain a snapshot of the Layout Service output for a route (for the Next.js SDK), and query items by field values. It is the publishing target for XM, SitecoreAI, Content Hub and Content Hub One. The Sitecore changelog shows the platform now branded SitecoreAI, and a third-party pricing guide dates its launch to 10 November 2025 and says XM Cloud is its core, which I could not confirm in a Sitecore source.

The developer model is a JavaScript front end (typically Next.js) that calls Experience Edge, with the Content SDK handling retries. The documented limit that shapes your build is **80 requests per second** on the endpoint, and Sitecore warns that a large statically generated Next.js build can hit it, which is why the SDK has a retry strategy with 3 retries by default.

What it asks of you: a JavaScript front-end team, a content tree and template mindset, and attention to Edge caching and rate limits during builds.

### Contentful

Contentful's domain model is four entities: user, organisation, space and environment. A space holds content and media and has its own content model. Environments inside a space allow isolated changes, and aliases let you switch the target environment. A content type defines up to **50 fields**, and the technical limits page lists a **GraphQL request size of 8 KB** and a **response size of 7 MB**. The GraphQL Content API describes a query complexity limit, with a default collection limit of 100 and a maximum of 11,000 entities in a request.

Plans meter API calls and asset bandwidth, with overage rules in the service order, so a high-traffic site needs a caching layer you control.

**Ownership has changed.** Salesforce completed its acquisition of Contentful on 1 September 2026. For a buyer this is a vendor-risk item, not a technical one. Roadmap priorities may shift towards Salesforce products such as Agentforce and Data 360, and contract terms, partner programmes and pricing may be reviewed over time. Coverage I read says Contentful continues as a standalone product for now, but that is commentary, not a contractual commitment. Ask for written answers (see the lock-in questions below). Contentful's own post says Gartner's 2026 Magic Quadrant for Digital Experience Platforms, dated 23 November 2026, names it a Leader under the heading "Salesforce (Contentful)". I did not read the full report, so I make no claim here about where any other vendor, including Adobe, is placed.

What it asks of you: you build the website yourself, because Contentful is the content layer. Page building, preview, routing, personalisation, search and forms come from other products, your code or Contentful's own add-ons.

### Optimizely CMS 13

Optimizely describes CMS 13 as a cloud-first system built on **.NET 10** that delivers content through a headless architecture powered by **Optimizely Graph**, a GraphQL-based service that indexes and serves content. Two components are mandatory in every licence: **Opti ID** (single sign-on) and **Optimizely Graph**. Content types are C# classes indexed to Graph. Visual Builder is the default editing experience, and ASP.NET MVC rendering remains available for teams that want server-side rendering.

Graph's published limit is **1,500 requests per 10-second window (150 queries per second) by default** on the main content endpoint, with 3,000 for elevated allocations. Each endpoint has its own limit, and a content type update is far lower.

What it asks of you: .NET skills, an indexing mindset (content must sync to Graph) and care with Graph rate limits when you design caching and builds.

## What the numbers tell an architect

Limits are not a reason to reject a platform. They tell you where to spend design effort.

| Platform | Published constraint | What I would design for |
|---|---|---|
| AEM (Cloud Service) | Cluster-aware code, ephemeral disk, immutable code deployment | Stateless services, resumable jobs, a clean split of code and content |
| SitecoreAI | 80 uncached requests per second on Experience Edge | ISR or caching, careful SSG builds, retry strategy |
| Contentful | 50 fields per content type, 8 KB GraphQL request, 7 MB response, complexity cap | Smaller content types, persisted or simple queries, a CDN or cache layer |
| Optimizely CMS 13 | 1,500 requests per 10 s on Graph by default | Edge caching in front of Graph, indexing plan, sync monitoring |

Notice what is common: every platform expects you to cache in front of the content API and to design for rate limits, whatever the marketing says about "scale". In AEM the equivalent is Dispatcher and the CDN, which I cover in the [Dispatcher caching post]({{ '/blog/2026/11/dispatcher-on-aem-as-a-cloud-service-caching-and-invalidation/' | relative_url }}).

## Where each platform tends to fit

These are judgements from the architecture above, not guarantees.

| Platform | Tends to fit when | Think twice when |
|---|---|---|
| **AEM** | You need authoring and governance at scale, a mature DAM next to the CMS, multi-brand and multi-market operation, and an Adobe stack around it (Analytics, Target, Assets, Forms) | The team is small, the sites are simple, or you do not want a platform with its own operating cadence |
| **SitecoreAI** | You want a SaaS DXP with a JavaScript front end, and you are already invested in Sitecore content, marketing and search products | You have no JavaScript front-end capability, or you rely on cost certainty at traffic peaks (Sitecore's pricing is quoted per customer) |
| **Contentful** | The product is mostly structured content used across channels, with strong in-house front-end engineering | Authors need a page-building, in-context editing experience out of the box, or you need an integrated DAM and forms stack |
| **Optimizely CMS 13** | You are a .NET organisation, want visual authoring with a typed content model, and may combine CMS with Optimizely's experimentation and commerce products | You have no .NET skills or you want to avoid a mandatory Graph dependency |

## A scoring method you can reuse

Eight dimensions, weights agreed before demos. Example weights below; change them.

| Dimension | Weight | Evidence to gather |
|---|---|---|
| Authoring experience | 20 | A scripted task done by your authors in each tool, timed |
| Content modelling fit | 15 | Your hardest model rebuilt in each platform |
| Delivery and performance | 15 | Core Web Vitals on a proof-of-concept page, with a cold cache |
| Integration and extensibility | 10 | Your two hardest integrations, built |
| Governance and security | 10 | Roles, workflow, audit, SSO and data residency answers in writing |
| Team skills and hiring | 10 | Current skills versus the stack, and local hiring market |
| Operating model and upgrades | 10 | Who patches, who tests, what happens to custom code on upgrade |
| Three-year cost | 10 | Quote plus build and run, using the model below |

Score 1 to 5, multiply by weight and total. The score is not the decision. The value is that it forces the argument about weights and makes each score point to evidence.

## A three-year cost model

Enterprise pricing for these platforms is mostly quoted, so build the model with your own inputs and fill the licence line from a written quote. The structure:

1. **Licence or subscription.** Ask which unit drives it: visits, API calls, users, environments, modules, regions. Ask what happens at 2x traffic. A third-party guide describes Sitecore licensing as driven by visits, environments and modules, and Contentful's published limits page lists API calls and asset bandwidth. Confirm each with the vendor.
2. **Add-ons you will actually need.** Search, personalisation, DAM, forms, commerce, translation, analytics.
3. **Build.** Front-end and back-end effort, content migration, integrations, testing.
4. **Run.** Platform administration, release management, support, monitoring.
5. **Hosting and CDN** for anything the vendor does not include.
6. **People.** Hire or train, and the loaded cost of each role.
7. **Exit.** What would it take to leave: content export, URL and redirect continuity, rebuilding templates.

My [cost post for AEM]({{ '/blog/2026/11/real-cost-of-aem-licences-hosting-build-and-run/' | relative_url }}) gives a worked structure for the same lines.

## Questions that expose lock-in

Ask each vendor in writing.

1. How do I export all content, including structure, references, variants and history, in a documented format?
2. Which parts of my code depend on a proprietary SDK or query language?
3. What is the licence unit, and what is the overage rate?
4. What are the documented limits for my expected traffic, entries, assets, locales and environments?
5. What is the upgrade and deprecation policy, and how much notice do I get?
6. Where is my content stored and processed, and can I choose a region?
7. What is the support model, and what are response times for a production incident?
8. Which capabilities in the demo are separate products with separate licences?
9. If the vendor has been acquired or changes owner, what happens to my roadmap commitments, pricing, support terms and data-processing terms, and can I terminate without penalty on a change of control?

Questions 8 and 9 save more money than any negotiating tactic. Question 9 matters most for Contentful today, because of the Salesforce acquisition, but ask it of every vendor.

## The proof of concept that matters

Two weeks, one small team, and a scope that is deliberately uncomfortable:

- **Model** your most complex content type, with references, localisation and variants.
- **Author** a real page with a real editor, and time it.
- **Deliver** it through the platform's recommended front-end path with a cold cache, and record Lighthouse and latency.
- **Integrate** one real system, for example a PIM or a search service.
- **Break it**: publish 5,000 items, request at 2x expected load, update a content type with existing content.
- **Check the exit**: export the content and see what you get.

Write down what was easy and what was not, and repeat the same tasks for every vendor.

## Mistakes I keep seeing

- **Choosing from a report.** Analyst quadrants summarise vendors, not your estate.
- **Weights after demos.** Predictable bias.
- **Comparing licence only.** People and add-ons are usually larger.
- **Treating "headless" as a benefit in itself.** It moves rendering, preview and personalisation to your team. That is a cost as well as a freedom.
- **Skipping the exit question.** Moving content out is never as easy as moving it in.
- **Ignoring the author.** The system you pick is lived in daily by editors. Include them in scoring.
- **Letting the demo site drive the decision.** Use your content.

## For AEM teams

If you are inside AEM, the useful thing about this exercise is not to leave. It is to know exactly what you would need to be true to leave, and which of those things are false today. Keep the scoring sheet; run it at each major renewal, and record your decision as an architecture decision record so the next architect sees why.

## Closing thought

All four platforms can run a serious digital estate. The better question is which one your organisation can run well for the next five years: with the skills it has, the content it has and the budget it can sustain. Get the weights agreed first, check the limits, build the uncomfortable proof of concept, and write the decision down along with the evidence.

If you are running a platform selection and want an independent architect's view, [get in touch](/contact/).

### References

- [AEM Sites videos and tutorials: delivery options overview](https://experienceleague.adobe.com/en/docs/experience-manager-learn/sites/overview) (Adobe Experience League)
- [Headless content delivery using Content Fragments with GraphQL](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/content-fragments/content-delivery-with-graphql) (Adobe Experience League)
- [Experience Edge](https://doc.sitecore.com/sai/en/developers/sitecoreai/experience-edge.html) (Sitecore Documentation)
- [Use retry strategies for requests to Experience Edge](https://doc.sitecore.com/sai/en/developers/content-sdk/20/use-retry-strategies-for-requests-to-experience-edge.html) (Sitecore Documentation)
- [Sitecore changelog](https://doc.sitecore.com/changelog/sitecoreai) (Sitecore Documentation)
- [Contentful domain model](https://www.contentful.com/developers/docs/concepts/domain-model/) (Contentful Docs)
- [Contentful technical limits](https://www.contentful.com/developers/docs/technical-limits/) (Contentful Docs)
- [Contentful in the 2026 Gartner Magic Quadrant for Digital Experience Platforms](https://www.contentful.com/blog/2026-gartner-magic-quadrant-digital-experience-platform/) (Contentful blog, 2 December 2026; a vendor post, not the Gartner report)
- [Salesforce signs definitive agreement to acquire Contentful](https://www.salesforce.com/news/stories/salesforce-signs-definitive-agreement-to-acquire-contentful/) (Salesforce newsroom, with an editor's note confirming completion on 1 September 2026)
- [2026.12.0 release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) (Adobe Experience League)
- [Contentful GraphQL Content API](https://www.contentful.com/developers/docs/references/graphql/) (Contentful Docs)
- [CMS 13 overview](https://docs.optimizely.com/cms-13/docs) (Optimizely Docs)
- [Optimizely Graph rate limits](https://docs.optimizely.com/graph/docs/rate-limits) (Optimizely Docs)
- [Sitecore pricing 2026: SitecoreAI, XP and XM licensing and cost drivers](https://www.kogifi.com/articles/sitecore-pricing) (Kogifi; third-party, not a Sitecore source)
