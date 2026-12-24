---
layout: post
title: "Consent, privacy and performance: cookie banners, Adobe Web SDK and the DPDP Act"
seo_title: "DPDP Website Consent, Web SDK and Performance"
description: "Plan website consent across India and the EU, configure Adobe Web SDK thoughtfully, and measure third-party performance without treating a banner as compliance."
ai_summary: "A website consent design needs an inventory of purposes and vendors, jurisdiction-specific legal decisions, a consent interface, enforcement in each tag or SDK, and verification of real network behavior. Adobe Web SDK pending consent queues events locally until a decision; Google basic and advanced consent modes have different pre-consent network behavior. India's DPDP regime is being brought into force in phases."
date: 2027-02-19 10:00:00 +0530
category: digital-experience
image: /assets/img/og/dpdp-consent-adobe-web-sdk-performance.png
tags: [Privacy, DPDP Act, Consent, Adobe Web SDK, Performance, Edge Delivery Services]
---

A cookie banner can look complete while the page sends analytics requests before the visitor makes a choice. The opposite problem also occurs: a compliant-looking implementation blocks the consent interface behind a large tag manager, slows the page and makes the choice difficult to use.

The right unit of work is not the banner. It is the path from a visitor's choice to each script, request and data recipient, with an owner who can prove what happened. This article uses India and the EU as examples and explains technical trade-offs for Adobe Web SDK and third-party tags. It is **not legal advice**: counsel must determine which rules, lawful bases and exceptions apply to each service and jurisdiction.

The [EDS third-party scripts lesson]({{ '/learn/eds/third-parties/' | relative_url }}) covers a loading pattern; the [EDS performance guide]({{ '/blog/2026/11/edge-delivery-services-performance-keep-lighthouse-100/' | relative_url }}) covers the wider performance budget. Here the focus is how privacy decisions and real network behavior fit together.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **A banner is an interface, not enforcement.** Inventory every tag, purpose, recipient and actual pre-choice request.
- **Check India's staged commencement.** The DPDP Act and Rules were notified with different effective dates; do not describe every provision as already in force.
- **Separate laws and decisions.** GDPR processing rules, EU device-storage rules and India's DPDP Act are not interchangeable. Obtain advice for each jurisdiction.
- **Adobe Web SDK `pending` queues events locally.** On consent, queued events can be sent; if collecting those earlier interactions is not permitted, do not create them while waiting.
- **Google advanced consent mode can send cookieless measurements when consent is denied.** Basic and advanced implementations are not equivalent to “no request.”
- **Consent is a prerequisite where required, not a performance phase.** After a permitted choice, load non-critical work at a suitable time and measure the actual page.

![Consent workflow: inventory and legal assessment define defaults; the consent interface communicates choices to each tag; network verification and monitoring provide evidence.]({{ '/assets/img/blog/dpdp-consent-adobe-web-sdk-performance/01-consent-enforcement.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Start with the law, the date and the actual service

**India.** The Digital Personal Data Protection Act, 2023 and the Digital Personal Data Protection Rules, 2025 have phased commencement. In a [14 November 2026 government release](https://pib.gov.in/PressReleasePage.aspx?PRID=2336151&reg=48&lang=2), India's Press Information Bureau says the Consent Manager registration framework came into effect on 13 November 2026 and other key provisions on individual rights, fiduciary obligations and the Board's inquiry and penalty processes are scheduled for 13 May 2027. The [Ministry of Electronics and Information Technology's rules page](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025-2) lists the rules, corrigendum and enforcement timeline.

That is a **status snapshot checked on 5 December 2026**, not a substitute for checking each provision, later notifications and other applicable law at release time. A website cookie banner is also not necessarily a registered DPDP Consent Manager; use the legal term only for the role defined by the law.

**EU.** The [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) addresses processing of personal data and has several possible lawful bases; consent is not the answer to every processing purpose. Separate rules on storing or accessing information on a user's device arise under the ePrivacy framework and national implementation. The applicable rules, consent standard, exceptions and enforcement can differ by jurisdiction. A tag being “analytics” or “essential” in a vendor console does not decide the legal classification.

For each market, ask counsel to document the purposes, lawful basis or other applicable conditions, notice, choice and withdrawal requirements, children's considerations where relevant, retention and vendor arrangements. Do not copy a European banner into India—or the reverse—and assume the wording and technical behavior are sufficient.

## Build a purpose-to-request inventory

Before deciding when to load anything, map what runs on a representative page, including tags injected by other tags:

| Purpose and example | Owner and recipient | Choice and default | Actual behavior to verify |
|---|---|---|---|
| Consent interface and saved preference | Privacy/product owner and CMP vendor | Counsel-approved design | Requests, storage and accessibility needed to present and remember the choice |
| Audience measurement | Analytics owner and measurement vendor | Based on the applicable market and policy | Requests, identifiers and payloads before and after the choice |
| Advertising or personalization | Marketing owner and each downstream recipient | Separate purpose decision where appropriate | Cookies, server calls and dependent tags |
| Support chat or embedded media | Service owner and widget vendor | Determine when the feature can load and what it sends | Requests on initial page load versus after interaction |

Keep the inventory versioned. Record the data fields, endpoint and domain, environments, trigger, retention or deletion owner and whether another service calls it. Test the live implementation; a tag-manager label alone is not proof of what a third-party script actually does.

## Make the choice drive the implementation

A robust consent state has an explicit initial value, a defined update when the visitor chooses and a way to restore or change a prior choice. The interface should be understandable and keyboard accessible, explain the purposes and offer choices that counsel has approved. Avoid making a refusal or later withdrawal an obscure multi-step journey.

The implementation must then communicate the decision to **every** relevant system: tag manager, Adobe Web SDK, analytics, advertising, experimentation, embeds and any server-side processing. A script loaded earlier in the page can run before a late consent update; setting one SDK's consent does not automatically govern unrelated vendors. Use a single agreed state model and test race conditions, multiple tabs, reloads and inconsistent or unavailable CMP state.

For a withdrawal, stop future processing as the policy and each vendor's API require, update the stored preference and any downstream integrations, and provide the applicable user-rights workflow. Stopping future requests does **not** by itself delete data already sent, remove every identifier or fulfill all rights requests. Confirm retention, deletion and processor responsibilities with counsel and each recipient.

## Adobe Web SDK: know what `pending` means

Adobe documents `defaultConsent` values `in`, `out` and `pending`; its [configuration reference](https://experienceleague.adobe.com/en/docs/experience-platform/collection/js/commands/configure/defaultconsent) says the default is `in` if it is not configured. In Adobe's documented behavior:

| Setting | General behavior before a subsequent decision | Design implication |
|---|---|---|
| `in` | Collection operates normally until an opt-out | Do not assume it matches a policy requiring prior consent |
| `out` | Data is discarded until an opt-in | Decide whether discarding unconsented events fits the requirement |
| `pending` | Events are stored locally until the consent decision | When consent becomes `in`, queued events may be sent; decide whether that history may be collected |

Adobe's [consent and identity guide](https://experienceleague.adobe.com/en/docs/experience-platform/collection/identity/consent) describes how `defaultConsent` and `setConsent` affect SDK requests and identity in the documented scenarios. It also distinguishes a default configured on each page load from a resolved choice persisted by the SDK. Verify your SDK version, implementation, other identity systems and current documentation; an existing first-party identifier or another vendor can have a different lifecycle.

If policy says interactions before consent must not later be transmitted, avoid issuing those optional event calls while consent is pending, or use another counsel-approved design; simply selecting `pending` is not a promise to discard them. Test rejection, grant, withdrawal, reload and return visit using the actual SDK and CMP. Never treat a generic SDK consent setting as a substitute for the purpose-level decisions your implementation needs.

## Google consent mode is a separate choice

Google describes [basic and advanced consent mode](https://developers.google.com/tag-platform/security/concepts/consent-mode). In its basic implementation, Google tags are blocked until interaction with the consent banner; in the advanced implementation, tags can load with denied defaults and send measurements without cookies while storage consent is denied. These are different network behaviors.

The point is not that one mode is automatically legal everywhere. Decide with counsel whether the specific request and data are permitted before or after a choice, and verify the configured tags rather than inferring “no data” from a denied storage flag. Google's [setup guide](https://developers.google.com/tag-platform/security/guides/consent) also notes that consent mode itself does not save the user's choice; the implementation must restore and update it.

Adobe's consent settings do not govern Google tags, and Google consent mode does not govern the Adobe SDK or arbitrary third parties. The CMP-to-vendor mappings and defaults must be explicit and tested independently.

## Make privacy and performance compatible

The consent interface must be available when needed; delaying a choice interface merely to improve a score can break the privacy workflow. Keep its essential implementation small and usable, and avoid layout movement that hides content or controls. Then, **when a tag is permitted to run**, decide whether it is truly needed on the page and whether it can load later or on an intentional user action.

A third-party script may consume transfer bytes, establish connections and run JavaScript on the main thread. That can compete with the largest contentful paint (LCP) or delay interactions relevant to INP. Deferring a script is not guaranteed to improve either metric: test the page on representative devices and networks, and review field data as well as controlled lab traces.

As an illustrative inventory, a 30 KB consent interface plus a permitted 50 KB analytics tag plus a 120 KB chat widget totals **200 KB** of input estimates. If chat is not loaded until requested, the initial estimated sum is 80 KB. These are arithmetic examples, not measured page weight, a prediction of LCP or INP, or permission to load the first two scripts. Caching, compression, dependencies and runtime overlap change the result.

Use the [third-party tag cost estimator]({{ '/tools/third-party-tag-cost-estimator/' | relative_url }}) to organize inputs and compare scenarios. Its totals are estimates, not real-user measurements or legal advice.

## Verify the network, not the banner text

In an authorized test environment and with synthetic data, capture a clean-session network trace and storage snapshot for each relevant market and scenario:

1. **No choice:** check requests, payloads, cookies, identifiers and queued events before any interaction.
2. **Reject or deny:** confirm the intended categories remain blocked or behave as specifically approved; look for indirect calls made by loaded tags.
3. **Accept selected purposes:** confirm only the chosen purposes activate and that vendors receive the correct state.
4. **Withdraw:** check immediate future requests, reload and return visit; separately verify the agreed data-rights process.
5. **Failure:** test unavailable CMP, slow scripts, stale saved choices and a denied network request using the documented safe default.

Repeat with a new browser profile and after relevant tag, CMP or SDK changes. Include server-side tagging, preconnects, beacons and embedded content in the review where they exist. Record date, environment, policy version, build, results and owner; do not store live identifiers or personal data in the test report.

## Common mistakes

- **“The banner appeared, so tags are blocked.”** Inspect the requests and storage before making a choice.
- **“No cookies means no network request.”** Some implementations can send measurements without cookies.
- **“Pending means events are discarded.”** Adobe documents a local queue that can be sent after opt-in.
- **“Consent in one SDK controls all vendors.”** Each integration needs a tested mapping and enforcement path.
- **“Withdrawal deletes everything automatically.”** Future enforcement and rights handling are separate work.
- **“A performance recommendation overrides privacy.”** Confirm authorization first; measure loading choices afterward.

{% assign forms_choice_post = site.posts | where: 'url', '/blog/2027/03/aem-forms-vs-eds-forms/' | first %}
{% if forms_choice_post %}For submission and residency decisions, see [AEM and EDS forms choices]({{ forms_choice_post.url | relative_url }}).{% endif %}

## Closing thought

Consent works when the legal decision, the visitor's choice and the actual data flow agree. Make that agreement observable, test it after changes and give someone ownership of the exceptions. If you are reviewing an AEM or EDS consent architecture, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [DPDP Consent Manager registration framework](https://pib.gov.in/PressReleasePage.aspx?PRID=2336151&reg=48&lang=2) (Press Information Bureau, 14 November 2026)
- [Digital Personal Data Protection Rules, 2025 and enforcement timeline](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025-2) (Ministry of Electronics and Information Technology)
- [General Data Protection Regulation](https://eur-lex.europa.eu/eli/reg/2016/679/oj) (EUR-Lex)
- [Adobe Web SDK `defaultConsent`](https://experienceleague.adobe.com/en/docs/experience-platform/collection/js/commands/configure/defaultconsent) and [consent and identity](https://experienceleague.adobe.com/en/docs/experience-platform/collection/identity/consent) (Adobe Experience League)
- [Consent mode overview](https://developers.google.com/tag-platform/security/concepts/consent-mode) and [setup guide](https://developers.google.com/tag-platform/security/guides/consent) (Google for Developers)
- [Loading third-party JavaScript](https://web.dev/articles/optimizing-content-efficiency-loading-third-party-javascript) (web.dev)
