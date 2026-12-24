---
layout: post
title: "Forms on AEM: Adaptive Forms, Edge Delivery Services or a third-party service?"
seo_title: "AEM Forms vs EDS Forms: How to Choose"
description: "Compare AEM Adaptive Forms, Edge Delivery forms and external form services on submissions, accessibility, licensing and residency."
ai_summary: "The form choice spans authoring, rendering and submission, not just page speed. Compare Adaptive Forms core components, Edge Delivery forms and external services by supported integrations, licence, accessibility, data residency and operational controls."
date: 2027-03-17 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-forms-vs-eds-forms.png
tags: [AEM Forms, Edge Delivery Services, Accessibility, Privacy]
---

The visible form is only the first step. The harder questions often begin after a visitor clicks submit: where does their data go, what happens on failure, and can everyone complete the journey?

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>
{::options toc_levels="2" /}

## TL;DR

- Compare the entire journey: authoring, rendering, validation, submission and downstream processing.
- Adaptive Forms core components, EDS forms and third-party services have different capabilities and ownership; EDS itself also supports different authoring and submission approaches.
- Confirm licences and supported versions for the chosen workflow rather than assuming a Sites subscription includes Forms.
- Test accessibility, privacy, server-side validation, failure recovery and data residency with the actual configuration.

![Forms evaluation spans authoring, accessible rendering, secure submission and the data destination.]({{ '/assets/img/blog/aem-forms-vs-eds-forms/01-form-journey.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Compare the approaches

| Approach | Candidate fit | Investigate before choosing |
|---|---|---|
| AEM Adaptive Forms core components | A team needs AEM Forms authoring and supported data integration or workflows | Forms entitlement, supported components, submission and operational complexity |
| Forms delivered through Edge Delivery Services | A fast content-led journey with a supported document-based or Universal Editor form workflow | Authoring choice, form capabilities, submission destination and licence |
| Third-party form service | A specialised service meets the journey and integration requirements | Vendor security, accessibility, data processing, embed performance and exit strategy |

These are not mutually exclusive products: an EDS-delivered form can use AEM Forms capabilities. Adobe's [EDS forms overview](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/build-forms/overview) distinguishes authoring options and submission paths. Its [Universal Editor creation guide](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/build-forms/universal-editor/create-forms) lists an active Forms licence for that workflow. Other configurations have different requirements; confirm contract and support with the vendor.

## Follow the submission, not just the page

Map every hop: browser, submission endpoint, validation, storage, notifications, workflow and the system of record. Adobe documents Forms Submission Service and AEM Publish submit actions for supported EDS workflows in its [submission guide](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/build-forms/configure-submission-action-for-eds-forms). A spreadsheet or email destination may suit low-risk data but is not automatically suitable for sensitive submissions.

Agree on server-side validation, rate limiting, attachment scanning, transport encryption, access control, retention, deletion and incident response. CORS controls browser access; it does not authenticate a requester or replace server-side authorization. Design retries and duplicate handling with the receiving system, and show an explicit error if submission is not confirmed.

An illustrative test sends ten valid submissions, two invalid submissions and one deliberate network interruption. Verify all ten accepted records reach the intended destination once, both invalid requests are rejected server-side, and the interrupted user sees a recoverable state. This is a small acceptance example, not a production load or security test.

## Accessibility and data residency

Test labels, instructions, keyboard order, focus after errors, required fields, validation messages, screen-reader announcements and accessible confirmation. Test the actual embedded or customized form; vendor claims do not certify a particular implementation. Include attachments and multi-step navigation when present. The [accessibility guide]({{ '/blog/2026/12/european-accessibility-act-enforcement-en-301-549-wcag-2-2/' | relative_url }}) explains broader compliance planning.

For residency, ask where each service processes, stores, backs up and logs data, including integrations and support access. Obtain contractual commitments and legal review where required; the page's hosting region alone is not evidence that every submission stays there. Minimize collected fields and document purpose and consent where applicable; see [consent and performance]({{ '/blog/2027/02/dpdp-consent-adobe-web-sdk-performance/' | relative_url }}).

## Run a representative pilot

Select one real journey and implement the same required fields and failure cases in each shortlisted approach. Compare author effort, integration and licence cost, accessibility results, data flow, monitoring, recovery and change ownership. Include a realistic migration or export test before committing to a provider. For EDS dynamic form patterns, see the [forms lesson]({{ '/learn/eds/forms-dynamic-data/' | relative_url }}).

## Common mistakes

- **Choosing based only on form rendering speed.** Submission reliability and ownership matter too.
- **Assuming browser validation protects the backend.** Validate again at the server.
- **Treating a feature list as accessibility evidence.** Test the complete customised journey.
- **Assuming a region from the frontend URL.** Verify every processor and storage location.
- **Ignoring failed or duplicate submissions.** Define what the user and operations team see.

Need help selecting a form architecture? [Get in touch]({{ '/contact/' | relative_url }}).

### References

- [Edge Delivery Services for AEM Forms overview](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/build-forms/overview) (Adobe Experience League)
- [Configure submit actions](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/build-forms/configure-submission-action-for-eds-forms) (Adobe Experience League)
- [Create and publish Adaptive Forms with EDS](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/build-forms/universal-editor/create-forms) (Adobe Experience League)
