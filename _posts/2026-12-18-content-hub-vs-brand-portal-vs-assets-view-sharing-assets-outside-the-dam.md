---
layout: post
title: "Content Hub vs Brand Portal vs Assets view: how to share assets outside the DAM"
seo_title: "Content Hub vs Brand Portal vs Assets View: Sharing AEM Assets"
description: "How to share AEM Assets with agencies, partners and the public in 2026: Content Hub, Assets view links, Brand Portal and delivery URLs, with licence caps."
ai_summary: "AEM Assets offers several ways to get assets to people outside the DAM, and they suit different audiences. Assets view share links give external recipients a preview and download with no sign-in, with a default expiry of two weeks. Content Hub is a self-service portal in which all approved assets appear in a flat hierarchy; it supports onboarded users, private and public share links with expiry (public links typically 24 hours to one week), password protection and revocation by administrators, AI Search and a copy-delivery-URL action. Its licence includes a cap on Content Hub Limited users (250 for Assets Ultimate and Assets as a Cloud Service, 50 for Assets Prime), and it has documented limits: nested collections appear as a single flat list, collections have no custom cover images and download reports are obtained through Adobe Support. Adobe describes Content Hub as the next evolution of Brand Portal. Websites and apps should use delivery URLs from Dynamic Media or OpenAPI delivery rather than share links. I could not find a published Brand Portal end date, so confirm the timeline with Adobe."
date: 2026-12-18 10:00:00 +0530
category: aem-assets
tags: [AEM Assets, Content Hub, Brand Portal, Assets view, DAM, Asset Sharing, Governance]
---

Every DAM eventually has the same conversation. Someone outside the creative team needs an asset: an agency building a landing page, a retail partner that wants this season's imagery, a journalist asking for a logo. The first answer is an email attachment. The second is a shared drive. The third, after a compliance review, is "can we do this properly in AEM?"

Doing it properly in AEM now means choosing between four mechanisms that overlap but are not interchangeable. Assets view can generate a link. Content Hub is a self-service portal with its own sharing. Brand Portal is the older, separate service that many organisations still run. And for anything a website or an app displays, you should not be sharing at all: you should be delivering.

This post compares them by audience, sets out the limits Adobe documents, covers licensing and governance, and explains how to think about a move from Brand Portal. It builds on the [collections and sharing lesson]({{ '/learn/assets/collections-and-sharing/' | relative_url }}), which covers the mechanics. Here I focus on the decision.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Decide by audience.** A one-off recipient, an ongoing partner, a broad short-lived distribution and a website are four different problems.
- **Assets view share links** are the simplest option for a one-off recipient. They need no sign-in, and the default expiry is two weeks.
- **Content Hub is the strategic portal.** All approved assets appear in a flat, searchable hierarchy, with private and public links, expiry, password protection and revocation, and AI Search.
- **Content Hub has a licence cap on its Limited users:** 250 for Assets Ultimate and Assets as a Cloud Service, 50 for Assets Prime. Check how many partners you really have.
- **Know its documented limits.** Nested collections become one flat list, there are no custom collection cover images, and download reports come from Adobe Support, not a self-service report.
- **Brand Portal:** Adobe describes Content Hub as its next evolution, free to Assets as a Cloud Service customers, with migration support. I could not find a published end date, so get the timeline in writing.
- **Do not share links to feed a website.** Use delivery URLs from Dynamic Media or the OpenAPI delivery, with proper caching and governance.
- **Approval is your gate.** Only approved assets appear in Content Hub, so your approval workflow is also your external-sharing control.

![Decision guide choosing how to share AEM assets by audience: Assets view share link for one-off recipients, Content Hub with onboarded users for ongoing access, Content Hub public links for short-lived broad distribution, delivery URLs for websites and apps, and a migration plan for Brand Portal estates]({{ '/assets/img/blog/content-hub-vs-brand-portal-vs-assets-view-sharing-assets-outside-the-dam/01-sharing-by-audience.svg' | relative_url }}){: width="1200" height="520" loading="lazy" decoding="async"}

## The four mechanisms in plain terms

### 1. Assets view share links

In Assets view you can select assets or folders and click **Share Link** to generate a link for external stakeholders who do not have access to the application. You set an expiration date, and by default it is two weeks from the date of sharing. Recipients can preview assets, switch between list and card views, and download selected assets as a zip file with a sub-folder per asset.

It is quick, and it is deliberately simple. It suits "send these ten images to the agency". It does not give recipients search, a catalogue or ongoing access.

### 2. Content Hub

Content Hub is a component of AEM Assets as a Cloud Service that provides self-service discovery, download and reuse of approved assets for business users and external partners. The key design idea: **every approved asset in AEM Assets becomes available in Content Hub automatically, in a flat hierarchy**. Approval is the gate, so only reviewed assets appear.

What it gives you, from Adobe's documentation:

- **Search and discovery.** Metadata drives search. AI Search, added in the 2026.9 release, understands intent and supports multilingual queries. Administrators can switch between AI Search and keyword search. For how metadata quality affects it, see [AI metadata in AEM Assets]({{ '/blog/2026/12/ai-metadata-aem-assets-brand-aware-metadata-smart-tags-content-hub/' | relative_url }}).
- **Sharing.** Users can share assets or whole collections by generating a link. There are **private links** (recipient needs access) and **public links** (anyone with the link, no sign-in). Public links carry their own expiry, typically from 24 hours to a week. Administrators can manage shared links with password protection, expiration and revocation. Shared links can be updated by adding or removing assets and collections.
- **Collections and Smart Collections.** Collections group assets. Smart Collections, new in 2026.9, store the search criteria rather than the assets, so newly approved matching assets appear automatically.
- **Delivery URLs.** Users can now copy an asset's delivery URL from its properties, to embed approved assets in websites, apps and other systems.
- **Download experience.** Multiple renditions can be downloaded in a flat folder layout.
- **Light editing and variations.** Non-creative users can edit existing content, build on-brand variants from approved templates, and use Adobe Firefly generative capabilities.

Adobe's public positioning, in its "Content Hub vs Brand Portal" session: Content Hub is the next evolution of Brand Portal, free to all Assets as a Cloud Service customers, with attribute-based access control and improved sharing.

### 3. Brand Portal

Brand Portal is the older, separate service that lets administrators publish assets from AEM Assets to a portal and share them with internal users and external partners and vendors. Its share-link feature has its own settings: the default link expiry is seven days, and an option controls whether recipients can download the original file.

As I understand it, its main characteristic is a **separate publishing step**: assets are published to Brand Portal, so there is a second set of access control to maintain. Content Hub removes that step by showing approved assets automatically.

### 4. Delivery URLs for sites and apps

If a website, email or app displays the asset, do not share a link. Use a delivery URL. That means Dynamic Media (classic Image Serving or the OpenAPI delivery) or, for Edge Delivery Services, the asset delivery integrations. Delivery URLs are designed to be cached at a CDN, resized and format-converted, and they respect governance and expiry. Share links are not designed to be embedded: they expire, they can be revoked, and they are not performance-optimised. Content Hub's "copy delivery URL" action is a convenience for getting at the right URL, not a reason to embed a share link. See [image optimisation on AEM]({{ '/blog/2026/11/image-optimisation-on-aem-dynamic-media-and-edge-delivery-services/' | relative_url }}) and the lesson on [delivering assets]({{ '/learn/assets/delivering-assets-overview/' | relative_url }}).

## Side by side

| | **Assets view share link** | **Content Hub** | **Brand Portal** | **Delivery URL** |
|---|---|---|---|---|
| **Audience** | One-off external recipients | Internal users, partners, regions; public links for broad recipients | Internal users and external partners (legacy estates) | Websites, apps, emails |
| **Recipient needs a login?** | No | Onboarded users yes; public links no | Authorised users | No |
| **Search and browse** | Folder navigation only | Flat catalogue, metadata search, AI Search | Search within published assets | Not applicable |
| **How assets get there** | Selected at share time | All approved assets appear automatically | Published to the portal | Reference by URL |
| **Expiry** | Date you set; default two weeks | Public links typically 24 hours to a week; private link expiry settable | Date you set; default seven days | Governed by caching and asset state |
| **Admin controls** | Per link | Password protection, expiry and revocation of shared links | Link share settings, original-download option | CDN and asset governance |
| **Best for** | "Send these to the agency" | Self-service for people who need assets regularly | Existing estates being migrated | Anything displayed on a page |

## The limits and the licence

Adobe publishes a knowledge-base article on Content Hub features, limitations and migration considerations, and it states that the limits are by design in the current implementation. Read it before a migration decision. The points that matter most:

| Topic | What Adobe documents |
|---|---|
| **Limited users** | Assets Ultimate and Assets as a Cloud Service include **250 Content Hub Limited users**; Assets Prime includes **50**. There is a cap on external partners or vendors based on licence tier |
| **Collections** | Approved assets appear in a flat hierarchy. **Nested collections appear as a single-level list**, not as drillable parent and child containers |
| **Portal header** | Administrators can define several top-level custom links. **No multi-level dropdown menus**; many links may collapse into an overflow menu |
| **Collection cover images** | Not supported. Tiles show member-asset thumbnails only |
| **Download reporting** | No built-in self-service report. Download events (user ID, asset, timestamp) are captured, and **you export them by contacting Adobe Support** |
| **Tags and search** | Group and find by product or campaign tags. Metadata drives search, not file size or other physical attributes. There is no page entity to bind assets as in some custom portals |

Three implications.

**Count your people before you commit.** A DAM with 400 external agency users and retailer staff does not fit a 250-user Limited cap, and the cap is on the people who access Content Hub. Adobe describes public links as intended for people who are not onboarded, so if many of your recipients are occasional, links may be a better fit than onboarding. If many are regular users, you need the numbers in writing.

**Flat is a feature and a limit.** Teams that built deep, meaningful folder trees for partners often find the flat catalogue uncomfortable at first. The fix is metadata and collections, not folders: the quality of tags and fields becomes the navigation. That is another reason to invest in [metadata design]({{ '/learn/assets/metadata-schemas/' | relative_url }}) first.

**Reporting is a process question.** If your partner agreements require download reporting, plan how you will request exports, how often, and who owns the report. It is not a dashboard you can open on demand.

## Governance: approval, expiry and revocation

Sharing multiplies the cost of mistakes. A wrong asset on an internal share is embarrassing. On a public link it is a release.

**Approval is the control.** Because Content Hub shows only approved assets, your approval workflow decides what can reach partners. Make sure approval means what it should: rights cleared, metadata complete, brand reviewed. If "approved" currently means "the designer finished", fix that before you open the portal. The [asset approvals lesson]({{ '/learn/assets/approvals-and-review/' | relative_url }}) covers the mechanics.

**Rights and expiry travel with the asset.** Assets with licence limits or an expiry date should be configured so they stop being available when the licence ends. My [expiry and rights lesson]({{ '/learn/assets/expiry-and-rights-management/' | relative_url }}) explains how. Do not rely on someone remembering to revoke a link.

**Set link policies.** Decide your default expiry, who may create public links, whether passwords are mandatory for sensitive collections, and how often you review active links. Administrators can revoke links, so the review is a real control.

**Different audiences, different assets.** Attribute-based access control, a headline of the Content Hub versus Brand Portal story, lets you govern access by metadata. I look at the delivery side of that in a later post on [governed asset delivery with attribute-based access control]({{ '/blog/2027/03/governed-asset-delivery-attribute-based-access-control-dynamic-media-openapi/' | relative_url }}).

**Design the DAM for the long term.** Sharing outside the organisation exposes the weaknesses in structure and metadata faster than anything else. The upcoming post on [designing a DAM that works in year three]({{ '/blog/2027/01/designing-a-dam-that-works-in-year-three-governance-metadata-insights/' | relative_url }}) covers roles, metadata ownership and the Insights dashboard.

## Moving from Brand Portal

Adobe's public message is clear: Content Hub is the next evolution of Brand Portal, it is available at no additional charge to Assets as a Cloud Service customers, and engineering support is available for migration. I could not find a published Brand Portal end-of-support date in the sources I reviewed. That matters, because it decides urgency. Ask your Adobe account team for the written support timeline for your contract, and put it in the plan.

A migration is a small programme, not a toggle. The questions I work through with clients:

| Area | Questions |
|---|---|
| **Inventory** | How many Brand Portal users, groups and shared links exist? Which are active? Which partners rely on them? |
| **Users and licensing** | How many people need onboarding into Content Hub, and does that fit the Limited user cap for your tier? |
| **Publishing model** | Brand Portal needs publishing; Content Hub shows approved assets automatically. Which approval and metadata rules must change? |
| **Folder-centric behaviour** | Which partner workflows depend on folder hierarchy? How will you replace them with collections, tags and Smart Collections? |
| **Branding and navigation** | What portal branding and header links do you need, within the flat navigation? |
| **Reporting** | Which download reports do you provide to partners or rights holders, and how will you produce them? |
| **Links and URLs** | Which existing Brand Portal links are embedded in emails, wikis or partner systems? Plan redirects or re-issued links |
| **Communication** | Partner training, a support route, and a cut-over date |

Run both in parallel for a short period, migrate a pilot group of partners first, and keep the old portal read-only until you are satisfied. The [DAM migration post]({{ '/blog/2027/02/migrating-to-aem-assets-from-sharepoint-bynder-box-file-share/' | relative_url }}) covers moving assets into AEM, and my [metadata CSV checker]({{ '/tools/assets-metadata-csv-checker/' | relative_url }}) helps validate the metadata you import.

## A worked example: Northwind

Northwind is a fictional outdoor retailer with a DAM on AEM Assets as a Cloud Service. Five audiences ask for assets.

| Audience | Need | Choice | Notes |
|---|---|---|---|
| Two creative agencies | A set of campaign files for three weeks | Assets view share link, 14-day expiry | One-off, no portal onboarding |
| 40 regional marketers | Daily access to approved imagery | Content Hub, onboarded users | Within the Limited user cap; metadata and collections do the navigation |
| 150 retail partners | Seasonal asset packs, no daily use | Content Hub collection shared by link, with expiry | Avoids onboarding 150 people against the cap |
| Press, at launch | Logos and product shots | Content Hub public link, one week, revoked afterwards | Short-lived, curated collection |
| The website and emails | Product imagery | Delivery URLs from Dynamic Media | Cached, resized, governed; never a share link |

Notice the last row. It is the most common mistake: a marketer copies a share link into a web page, and a month later the images disappear because the link expired.

## A decision guide

| If this is true | Prefer |
|---|---|
| One recipient or one agency, a few files, a few weeks | Assets view share link |
| People need to find assets themselves, regularly | Content Hub with onboarded users |
| Many occasional external recipients | Content Hub links with expiry, or a curated collection |
| A short, broad distribution | Content Hub public link with a short expiry, revoked after |
| A website, email or app displays it | Delivery URL from Dynamic Media or OpenAPI delivery |
| Partner agreements need download reports | Content Hub with a documented export process through Adobe Support |
| You run Brand Portal today | Plan a Content Hub migration and confirm the timeline in writing |
| Assets have licence or embargo limits | Rights and expiry metadata, plus governed delivery |

## Mistakes I keep seeing

- **Embedding share links in web pages.** They expire and break.
- **Treating "approved" as "designer finished".** In Content Hub, approved means visible to partners.
- **Onboarding everyone.** Count the cap, and use links for occasional recipients.
- **No link review.** Public links accumulate. Review and revoke on a schedule.
- **Rebuilding the folder tree for partners.** Flat is a feature. Put the effort into metadata and collections.
- **Assuming reporting exists.** Agree the export process before a partner asks.
- **Delaying the Brand Portal decision.** Without a written timeline you are guessing at urgency.

## For AEM teams

If you own the DAM, the practical sequence is: tighten what "approved" means, confirm your licence tier and Limited user numbers, classify your audiences with the table above, set link policies, and pilot Content Hub with one partner group. If you already run Brand Portal, start the inventory now so the timeline conversation with Adobe is informed. For the performance and governance of assets shown on websites, the [web-optimised images lesson]({{ '/learn/assets/web-optimised-images-and-core-web-vitals/' | relative_url }}) and the [caching and CDN lesson]({{ '/learn/assets/caching-and-cdn-for-assets/' | relative_url }}) are the right next reads.

## Closing thought

Sharing outside the DAM is where governance becomes visible. The mechanism you pick matters less than the controls behind it: a meaningful approval, good metadata, expiry that is enforced and a person who reviews the links. Pick the lightest tool for each audience, keep websites on delivery URLs, and treat Brand Portal as a project with a date, not a someday task.

If you are planning an asset-sharing model or a Brand Portal migration and want an independent view, [get in touch](/contact/).

### References

- [How to share links to assets (Assets view)](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/assets-view/share-links-for-assets-view) (Adobe Experience League)
- [Share assets and collections in Content Hub](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-hub/share-assets-content-hub) (Adobe Experience League)
- [Content Hub overview](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-hub/product-overview) (Adobe Experience League)
- [What's new in Content Hub](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-hub/whats-new) (Adobe Experience League)
- [AEM Content Hub features, limitations and migration considerations](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-43344) (Adobe knowledge base, updated 7 October 2026)
- [Content Hub vs. Brand Portal](https://experienceleague.adobe.com/en/on-demand-events/content-hub-versus-brand-portal) (Adobe Experience League on-demand session)
- [Share assets as a link in Brand Portal](https://experienceleague.adobe.com/en/docs/experience-manager-brand-portal/using/share/brand-portal-link-share) (Adobe Experience League)
- [2026.9.0 release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-9-0) (Adobe Experience League)
