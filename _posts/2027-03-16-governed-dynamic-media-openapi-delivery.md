---
layout: post
title: "Governed asset delivery: Dynamic Media OpenAPI, IMS and access boundaries"
seo_title: "Governed Dynamic Media OpenAPI Delivery"
description: "Separate Content Hub ABAC from Dynamic Media delivery restrictions and test access, expiry and caching."
ai_summary: "Content Hub ABAC and Dynamic Media with OpenAPI restricted delivery are distinct controls. Adobe documents IMS users and groups, scheduled asset activation, bearer-token and specific secure-cookie delivery flows. Verify entitlement, cache behavior, alternate URLs and revocation end to end."
date: 2027-03-16 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-assets
image: /assets/img/og/governed-dynamic-media-openapi-delivery.png
tags: [AEM Assets, Dynamic Media, Security, Governance, CDN]
---

A licensed image can be approved for a team without being approved for the public internet. Governance must travel with the delivery path: hiding an asset in a library does not automatically protect every URL that can serve its binary.

The [DAM governance model]({{ '/blog/2027/01/designing-dam-governance-model-aem-assets/' | relative_url }}) sets ownership and metadata. This article focuses on delivery boundaries.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>
{::options toc_levels="2" /}

## TL;DR

- **Content Hub ABAC** uses asset metadata and group rules for Content Hub access; do not assume it governs every delivery endpoint.
- **Dynamic Media with OpenAPI restricted delivery** documents restrictions for selected Adobe IMS users or groups and scheduled activation.
- Token and secure-cookie flows have different prerequisites. The documented cookie integration is for specific AEM Publish/Preview setups, not a generic promise for every site.
- Treat the URL, downstream caches, alternate copies and already-downloaded files as separate risks.
- At the time of writing (December 2026), Adobe's release notes (2026.9.0 to 2026.12.0) list Secure Delivery with Attribute-based Access Control in Dynamic Media with OpenAPI as **Limited Availability**, and the Dynamic Media Prime and Ultimate page lists secure delivery of assets as an **Ultimate** capability. Enabling it goes through Adobe Enterprise Support. Verify current entitlement, availability and configuration with Adobe before relying on the feature.

![Asset access is governed separately at library, delivery and downstream cache boundaries.]({{ '/assets/img/blog/governed-dynamic-media-openapi-delivery/01-governance-boundaries.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Separate the controls

| Control | Documented purpose | Do not assume |
|---|---|---|
| Content Hub attribute-based access control (ABAC) | Metadata-based rules govern access for user groups in Content Hub | A Content Hub rule automatically protects all other delivery channels |
| Dynamic Media with OpenAPI IMS restrictions | Restrict delivery of approved assets to selected IMS users or groups using asset metadata | Every identity provider, browser and endpoint works without integration |
| Asset on/off time | Schedule activation or deactivation of delivery | Previously downloaded copies can be recalled |
| Downstream cache and consumer | Deliver content to users and applications | A shared cache always enforces the original access decision |

[Adobe's ABAC documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-hub/attribute-based-access-control) describes Content Hub specifically. [Restricted delivery documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/restrict-assets-delivery) describes the separate Dynamic Media mechanism. The documentation reviewed in December 2026 says IMS restriction setup is not self-service and directs customers to Enterprise Support. The release notes say that users outside the permitted list receive a 404 and the asset is not delivered. They list the feature as Limited Availability, and the [Dynamic Media Prime and Ultimate page](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dm-prime-ultimate) (updated 29 September 2026) lists secure delivery of assets under Ultimate. Recheck availability and entitlement before implementation, because limited availability features can change status between releases.

## Map the delivery flow

Adobe documents IMS bearer tokens for supported author and Asset Selector requests and server-side integrations. For a documented custom-identity-provider flow on AEM Publish/Preview, it describes a secure `delivery-token` cookie and a delivery custom domain that is a subdomain of the publish domain; it directs customers to support for details. Confirm configuration, token lifetime, identity mapping and support for your own architecture. Do not put bearer tokens in URLs or browser-visible client code.

As an illustrative acceptance matrix, test three identities—authorized group member, non-member and anonymous—against one restricted test asset. Verify the supported Search and Delivery paths, then remove membership and repeat after the documented or agreed propagation period. Adobe's bearer-token example documents a `200` for authorized access and `404` for missing or unauthorized tokens; confirm actual behavior in the supported flow.

## Cache and lifecycle are part of security

Inventory Adobe's delivery path and any additional CDN, proxy, application cache, transformed rendition and alternate asset URL. Before enabling shared caching of restricted content, obtain an architecture-specific security review and verify enforcement on cache hits, not just misses. Test authorized then anonymous requests, group changes, expiration and invalidation. Do not infer safety from a URL being difficult to guess or from a cache key alone.

Set asset rights and activation dates with a named owner. Verify that off-time, unpublish and revocation propagate within your required window. Any asset already downloaded or copied to another system needs its own retention and removal process; no delivery setting can retract a copy already held by a recipient.

The [Dynamic Media URL builder]({{ '/tools/dynamic-media-url-builder/' | relative_url }}) can help explore URL shapes; generating a URL does not validate authorization or entitlement.

## Common mistakes

- **Confusing library visibility with delivery authorization.** Test each supported path.
- **Assuming the cookie flow applies to any frontend.** Confirm the documented domain and identity prerequisites.
- **Caching restricted binaries without testing cache hits.** Include cross-user and revoked-access cases.
- **Treating a licence expiry as a complete takedown.** Account for copies and other delivery channels.
- **Using guessed metadata settings.** Work with Adobe support for the supported configuration.

For help designing an asset-governance implementation, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [Restrict delivery of assets](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/restrict-assets-delivery) (Adobe Experience League)
- [Content Hub attribute-based access control](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-hub/attribute-based-access-control) (Adobe Experience League)
- [Current release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) (Adobe Experience League, 2026.12.0, Limited Availability features)
- [Dynamic Media Prime and Ultimate](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dm-prime-ultimate) (Adobe Experience League)
- [Dynamic Media with OpenAPI overview](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/dynamic-media-open-apis-overview) (Adobe Experience League)
