---
layout: post
title: "A non-functional requirements catalogue for digital experience platforms"
seo_title: "NFR Template for Digital Experience Platforms"
description: "A practical NFR catalogue and copyable template for performance, availability, accessibility, SEO, security and recovery."
ai_summary: "A useful digital experience platform non-functional requirement defines an outcome, scope, measurable target, observation window, verification method, owner and response to failure. Example targets for performance, availability, accessibility, SEO and security must be adapted to business needs and supported by evidence rather than copied as universal commitments."
date: 2027-02-23 10:00:00 +0530
category: architecture
image: /assets/img/og/nfr-catalogue-digital-experience-platforms.png
tags: [Architecture, NFR, Digital Experience, Performance, Accessibility, Reliability]
---

“The site must be fast, secure and highly available” is not a requirement a team can verify. Fast for which users, on which journeys, measured over what period? Available to whom, and does an HTTP 200 response count if the page is broken?

A non-functional requirement (NFR) makes an important quality attribute concrete enough to design, test and operate. This catalogue is a starting point for an AEM or other digital experience programme, not a set of universal targets. Agree each number and exception with the people who own the outcome.

The [first-two-weeks architect playbook]({{ '/blog/2026/11/solution-architect-first-two-weeks/' | relative_url }}) introduces discovery and early NFR conversations. The [AEM go-live checklist]({{ '/blog/2026/11/aem-go-live-checklist/' | relative_url }}) covers release checks; this article supplies a reusable requirement format for work throughout delivery and operation.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Name the journey and population.** A public product page, a logged-in checkout and an authoring workflow have different risks.
- **Define the metric and window.** “99.9% availability” means little until good and eligible requests, the measurement point and exclusions are agreed.
- **Use evidence appropriate to the requirement.** Field data, automated tests, expert review and recovery exercises answer different questions.
- **Make ownership and failure response explicit.** A target without a decision-maker, monitoring and a remediation path is a wish.
- **Treat catalogue numbers as examples.** Legal, contractual and accessibility obligations require their own scope and specialist assessment.

![An NFR flows from business outcome and scoped metric through an agreed target, evidence, ownership and ongoing review.]({{ '/assets/img/blog/nfr-catalogue-digital-experience-platforms/01-nfr-lifecycle.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## The anatomy of a testable NFR

Each requirement should identify:

1. **Outcome and scope:** the user journey, service, audience, environment and critical dependencies.
2. **Measure and target:** the unit, threshold and—for distributions—the percentile and population.
3. **Window and conditions:** when and how often the measure is calculated, including agreed exclusions and expected load.
4. **Verification:** the data source, test method and evidence location.
5. **Accountability:** owner, approver, review date and action if the requirement is missed.

Separate a **requirement** from a **service-level indicator** (what is measured), an **objective** (a target for that indicator) and a contractual **agreement** (what parties have agreed commercially). They may relate, but an internal objective does not automatically amend a vendor SLA.

## Copyable template

```text
ID and quality attribute:
Business outcome and affected journey:
Scope: users, routes, environments and dependencies:
Indicator: numerator/denominator or metric definition:
Target: threshold, unit and percentile where relevant:
Measurement window and minimum usable sample:
Conditions and exclusions, with rationale:
Verification method, data source and evidence:
Accountable owner and approving stakeholder:
Failure response, exception owner and review date:
```

For example, “the product-page LCP should be 2.5 seconds or less at the 75th percentile of eligible mobile page visits over the agreed rolling 28-day window” is more actionable than “fast.” The team still needs to define eligible pages and visits, the source of field data, minimum sample, owner and what happens if the target is missed.

## A starting catalogue

The thresholds below are **illustrative** except where a cited standard or source is named. They are not a promise, a legal conclusion or a recommendation to copy every value. Each row needs a named owner and evidence.

| Attribute | Example requirement to adapt | Verification and scope decision |
|---|---|---|
| Loading | On the agreed public product-page population, field LCP is at most 2.5 s at the 75th percentile over a rolling 28 days, reported separately for mobile and desktop | Use a suitable real-user data source; define eligible views, minimum sample and handling of missing data |
| Responsiveness | For eligible sessions on the same journey, field INP is at most 200 ms at the 75th percentile over the same window, segmented by device | INP needs qualifying interactions; report insufficient data instead of treating absent observations as a pass |
| Availability | At least 99.9% of eligible public product-page requests over 30 days are successful under the agreed response and content checks | Define eligible traffic, successful response, monitoring location, exclusions and how outages affecting measurement are handled |
| Accessibility | The agreed purchase journey is designed to meet WCAG 2.2 Level AA, including full pages and complete processes | Assess all applicable criteria and states with automated and manual techniques; record the exact scope, user agents, findings and conformance status |
| SEO | Before launch, all URLs in the signed-off redirect inventory resolve to the approved destination and all sampled indexable templates emit the agreed canonical URL | Compare a versioned inventory and representative rendered responses; verify production after cutover |
| Security | All sampled protected operations deny unauthorized access in agreed role-based test cases before release | Define identities, operations and expected results; review with security and track unresolved findings |
| Recovery | In a non-production exercise, restore the agreed service within a four-hour RTO and demonstrate an RPO of at most one hour for the specified data | Define the failure scenario, starting timestamp, data sets, dependencies and successful restoration evidence |
| Content freshness | 95% of eligible approved content changes become visible on the public journey within 10 minutes over a rolling 30 days | Instrument approval and public visibility, define eligible changes, exclusions and how missing events are reconciled |

For LCP and INP, the numerical thresholds come from [web.dev's Core Web Vitals guidance](https://web.dev/articles/vitals), which recommends measuring the 75th percentile and segmenting mobile and desktop. The 28-day window and journey selection above are project choices. CLS is another important measure; add it where visual stability matters rather than assuming LCP covers it.

For accessibility, [W3C's conformance guidance](https://www.w3.org/WAI/WCAG22/Understanding/conformance.html) covers full pages and complete processes. A sample, automated scan or vendor report can provide useful evidence, but none alone proves the entire site conforms. Agree legal and contractual obligations separately with qualified specialists.

For SEO, a redirect and canonical check measures what the site sends, not whether a search engine will index or rank a page. Google describes canonical markup and redirects as signals and may choose a different canonical; see its [canonicalization guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).

## Work through availability instead of counting nines

Take the example **99.9% of eligible requests in 30 days**. If the agreed measurement sees 1,000,000 eligible requests, the illustrative budget is 0.1%, or **1,000 unsuccessful requests**. If it sees only 100 requests, a single failed request is 1%; low-volume services need careful interpretation. This is a request-based objective, not automatically a time-based downtime allowance.

Write down what “successful” means. A `200` with a blank page, a failed critical API call or content for the wrong user may not meet the business outcome. Agree how to count retries, client errors, bots, planned maintenance and measurement gaps; exclusions must be explicit, not applied after an incident to make the number look better.

The error budget is a decision aid: when it is being consumed too quickly, the owner can agree to slow risky changes, investigate or prioritize reliability work. Google's [SLO guidance](https://sre.google/workbook/implementing-slos/) explains request-based indicators and error budgets. It does not choose the right objective for your business.

## Make recovery measurable

RTO is the maximum acceptable time from interruption to restoration; RPO expresses acceptable data loss as a time interval. They answer different questions. A four-hour RTO and one-hour RPO are example choices, not a claim about AEM Cloud Service or any vendor's contractual capabilities. Confirm supported recovery options and third-party dependencies before agreeing a target.

Test a defined failure scenario with an agreed start time. Verify both the restored service and the currency and integrity of the relevant data; a running application with missing content has not necessarily met the recovery objective. Capture the results and any manual steps. The [AWS recovery-objective guidance](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html) provides useful definitions.

## Put the catalogue to work

At discovery, choose the few journeys where failure has the greatest user or business impact. Establish a baseline, identify obligations and propose targets with product, operations, security, accessibility and content owners. During delivery, link each selected NFR to acceptance tests and architecture decisions. Before release, review the evidence and exceptions; after release, monitor the same indicators and revisit targets when the service or traffic changes.

The [ADR and NFR builder]({{ '/tools/adr-nfr-builder/' | relative_url }}) exports a starting Markdown record in the browser. Its examples are placeholders: add the scope, method, owner and agreed thresholds before using them as requirements.

## Common mistakes

- **Using a number with no population or observation window.** A percentile without enough eligible observations is not meaningful.
- **Counting a test sample as proof of whole-site conformance.** Report exactly what was assessed and what remains unknown.
- **Confusing internal objectives with a vendor SLA.** Confirm contractual definitions and exclusions separately.
- **Treating a successful status code as a successful journey.** Include critical content and dependencies in the agreed indicator.
- **Making security a single percentage.** A passed test does not prove that no vulnerabilities exist; define specific controls and independent review.
- **Collecting NFRs once and never operating them.** Give each one an owner, evidence and a review cadence.

{% assign adr_post = site.posts | where: 'url', '/blog/2027/02/architecture-decision-record-examples-aem/' | first %}
{% if adr_post %}For capturing the choices that support these requirements, see [architecture decision records for AEM]({{ adr_post.url | relative_url }}).{% endif %}

## Closing thought

The catalogue is not the deliverable. The deliverable is a small set of agreed, measurable outcomes that teams can design for, verify and operate. If you need help turning platform goals into testable requirements, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [Web Vitals](https://web.dev/articles/vitals) (web.dev)
- [Implementing SLOs](https://sre.google/workbook/implementing-slos/) (Google SRE Workbook)
- [Understanding Conformance](https://www.w3.org/WAI/WCAG22/Understanding/conformance.html) (W3C)
- [Consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) (Google Search Central)
- [Define recovery objectives for downtime and data loss](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp01.html) (AWS Well-Architected)
