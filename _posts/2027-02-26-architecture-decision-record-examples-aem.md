---
layout: post
title: "Architecture decision records people actually read: a template and 10 AEM examples"
seo_title: "Architecture Decision Record Examples for AEM"
description: "A practical ADR template and ten illustrative AEM decisions covering delivery, authoring, search, integrations, caching and operations."
ai_summary: "An architecture decision record captures one significant decision, its context, alternatives, rationale, consequences and status. Ten illustrative AEM examples show how teams can document delivery, authoring, search, integration, caching and operational choices without treating any option as a universal recommendation."
date: 2027-02-26 10:00:00 +0530
category: architecture
image: /assets/img/og/architecture-decision-record-examples-aem.png
tags: [Architecture, ADR, AEM, Edge Delivery Services, Decision Making]
---

Six months after a project starts, somebody asks why the team chose a particular authoring model. The answer is usually in an old meeting, a slide nobody can find, or the head of someone who has left. A decision record should make that answer easy to recover.

An architecture decision record (ADR) is not a miniature specification for the whole platform. It captures **one consequential choice**, the context that made it reasonable, the alternatives and the costs the team accepted. This article provides a copyable template and ten realistic but **fictional** AEM examples. They illustrate how to reason; they are not claims about client projects or recommendations for every estate.

The [first-two-weeks architect playbook]({{ '/blog/2026/11/solution-architect-first-two-weeks/' | relative_url }}) explains when to start capturing decisions. The [NFR catalogue]({{ '/blog/2027/02/nfr-catalogue-digital-experience-platforms/' | relative_url }}) helps define the quality outcomes those decisions must support.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **One record, one significant decision.** Include the specific problem and the scope affected.
- **Record alternatives and costs.** A decision with no downsides or rejected options is hard to challenge or revisit.
- **Write the rationale at decision time.** Distinguish evidence from assumptions, and name the people who approve the choice.
- **Make follow-up observable.** Record an owner, test or measurement, and a condition that would trigger review.
- **Keep history.** If the decision changes, link a new record and mark the old one superseded; do not make the earlier rationale disappear.
- **Use the examples as prompts, not prescriptions.** A different authoring model, search engine or cache policy can be correct in a different context.

![An ADR lifecycle: frame the decision, compare options, agree and record the choice, verify consequences, and revisit or supersede it if context changes.]({{ '/assets/img/blog/architecture-decision-record-examples-aem/01-adr-lifecycle.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## When is a decision worth recording?

Write an ADR when a choice affects multiple teams or quality attributes, is expensive to reverse, changes a security or operating boundary, or is likely to be questioned later. The record should tell a new teammate what was decided and **why that option beat the alternatives under the constraints at the time**.

Do not require an ADR for every component name or CSS change. Conversely, do not avoid one for a risky integration because the choice was “obvious.” A short record is useful when it preserves a trade-off that would otherwise be lost.

Michael Nygard's [original ADR write-up](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) describes a short record with context, decision, status and consequences. [MADR](https://adr.github.io/madr/) offers a structured Markdown format with variants. The template below is a concise adaptation, not a required standard.

## A copyable ADR template

```text
# ADR-NNN: Decision title

Status: proposed | accepted | deprecated | superseded by ADR-NNN
Date and decision owners:
Scope and affected teams:

## Context
What problem, constraints and quality outcomes require a decision?
Which facts are verified, and which assumptions remain open?

## Options
What feasible alternatives were considered? What are their trade-offs?

## Decision and rationale
Which option was selected, for which scope, and why?
Who approved it and what evidence supported the choice?

## Consequences
What improves, what becomes harder, and what risks remain?

## Follow-up and review
Who will verify what, by when? Which change would trigger review?
Related requirements, evidence, and superseding decisions:
```

Keep the record with the code or in another version-controlled location the team can find. Avoid credentials, sensitive payloads or client information in a public repository. Link to evidence with appropriate access controls instead of copying it into the record.

## One worked example: authoring for a regional site

The following is a **fictional proposed decision**. It is not a description of a deployed customer system.

| ADR field | Example |
|---|---|
| Context | A regional campaign site needs visual page editing and an existing AEM-based review workflow. Authors and platform owners have not yet validated the pilot. |
| Options | AEM with Universal Editor; document-based authoring; a separate page-building service. |
| Proposed decision | Pilot Universal Editor with AEM authoring for this site, subject to an authoring and workflow trial. |
| Rationale | The existing AEM workflow and visual editing are important to this team; document authoring remains a credible option if the trial shows lower total friction. |
| Consequences | The team retains AEM authoring dependencies and must support its content model and integrations; the pilot does not establish that the approach is faster for every author. |
| Follow-up | Content lead observes a representative create-review-publish journey in non-production; platform owner verifies required permissions and integration support before acceptance. |
| Revisit | Reopen if the authoring workflow cannot meet agreed usability or governance needs, or if the pilot's prerequisites are unavailable. |

Adobe discusses [AEM and Edge Delivery authoring options](https://experienceleague.adobe.com/en/perspectives/adobe-document-authoring-and-aem-as-a-cloud-service-on-edge-delivery). The project's decision needs its own evidence; a product comparison alone is not a completed ADR.

## Ten AEM decisions worth capturing

Each row is a fictional example with a different context. The selected option is a **candidate under those assumptions**, not a default. Turn a row into a full record only after the affected owners review it.

| # | Context and candidate decision | Alternative considered | Consequence and review trigger |
|---|---|---|---|
| 1 | **Delivery:** pilot Edge Delivery Services for a public campaign section whose priority is page delivery and authoring speed | Continue with an existing AEM Sites delivery path | A mixed estate needs routing, operations and content ownership. Revisit if the pilot cannot meet agreed authoring, integration or performance needs. |
| 2 | **Authoring:** pilot AEM authoring with Universal Editor for the regional site described above | Document-based authoring | Teams support the AEM authoring model and its dependencies. Revisit after observing the author journey and validating governance. |
| 3 | **Headless delivery:** use a persisted GraphQL query for a public, cacheable content-fragment use case | A supported delivery API or another approved content service | Query lifecycle and cache invalidation need owners. Revisit if clients need unsupported filtering, different access behavior or freshness. |
| 4 | **Site search:** evaluate a dedicated search service for a multi-source catalogue requiring relevance tuning and facets | AEM repository queries or an EDS index where suitable | An external index needs ingestion, access controls, reconciliation and operating cost. Revisit if the measured workload does not justify the added service. |
| 5 | **Asset delivery:** pilot Dynamic Media for centrally managed, approved imagery used by several channels | Standard renditions or each channel's image pipeline | Delivery configuration, licensing and rights management become explicit dependencies. Revisit if channels or entitlements change. |
| 6 | **Background work:** use resumable Sling Jobs for a specific in-AEM background task | A separate worker service | The job must tolerate retries and an interrupted instance; AEM resource consumption still needs monitoring. Revisit if isolation or processing needs outgrow the agreed design. |
| 7 | **Integration:** consume supported AEM events through a durable, idempotent external worker and reconcile target state | Scheduled synchronization or a synchronous API call | The team owns duplicate handling, observability and reconciliation. Revisit if completeness, latency or event coverage does not meet the requirement. |
| 8 | **Cache policy:** cache a public, non-personalized page at shared layers with an agreed invalidation approach | Shorter caching or origin delivery | Stale content and invalidation need measurement; protected or user-specific responses need a separate policy. Revisit when content freshness or privacy requirements change. |
| 9 | **Service access:** use a narrowly scoped service user and mapping for a repository operation | A different supported integration boundary | ACLs, mapping and effective permissions must be tested and maintained. Revisit when the service's paths or operations change. |
| 10 | **Release ownership:** establish a shared platform-owned delivery path with application-team acceptance checks | Independent delivery paths where supported and appropriate | Shared changes can queue behind a common owner; define access, support and dependency escalation. Revisit if measured lead time or isolation requirements change. |

The headless example reflects Adobe's documentation that [persisted queries can be requested with GET and cached](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/graphql-api/persisted-queries); it does not mean every response should be publicly cached. The [event-driven AEM guide]({{ '/blog/2027/01/event-driven-aem-adobe-io-events-idempotency/' | relative_url }}) explains why duplicates and reconciliation matter. For authoring trade-offs, see [Universal Editor versus document-based authoring]({{ '/blog/2026/11/universal-editor-vs-document-based-authoring/' | relative_url }}).

## Manage the record after the meeting

Start with **proposed** while options or evidence remain open. Once the appropriate stakeholders agree, record the decision and mark it **accepted**. If the context changes, make a new decision rather than silently rewriting history: link the new record, mark the old one **superseded**, and explain what changed. A deprecated decision may no longer be recommended without necessarily having a single replacement; use statuses consistently within your team.

Use the [ADR and NFR builder]({{ '/tools/adr-nfr-builder/' | relative_url }}) to draft a Markdown record locally. It cannot determine whether the options, evidence or approvals are sufficient. Review records with delivery, operations, security, accessibility and content owners where their work is affected; the architect should not be the only person who can explain the choice.

## Common mistakes

- **Documenting the winner only.** Future teams cannot tell which alternatives were considered or why they were rejected.
- **Recording a vendor slogan instead of context.** Tie the choice to the actual journey, constraints and evidence.
- **Calling a hypothesis a fact.** Mark untested assumptions and give each an owner and follow-up.
- **Writing only benefits.** Operating cost, lock-in, migration and failure modes are consequences too.
- **Editing away a reversed decision.** Preserve the earlier rationale and link its successor.
- **Treating a record as approval.** The status and decision-makers must reflect the team's actual governance.

## Closing thought

An ADR succeeds when someone who missed the meeting can understand the decision, challenge its assumptions and know when to revisit it. Keep it short enough to read and specific enough to be useful. If you are reviewing AEM architecture decisions, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) (Michael Nygard)
- [Markdown Architectural Decision Records](https://adr.github.io/madr/) (MADR)
- [Document authoring and AEM as a Cloud Service on Edge Delivery](https://experienceleague.adobe.com/en/perspectives/adobe-document-authoring-and-aem-as-a-cloud-service-on-edge-delivery) (Adobe Experience League)
- [Persisted GraphQL queries](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/headless/graphql-api/persisted-queries) (Adobe Experience League)
- [AEM Eventing overview](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/overview) (Adobe Experience League)
