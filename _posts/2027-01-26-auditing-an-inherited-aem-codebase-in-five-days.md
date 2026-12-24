---
layout: post
title: "Auditing an inherited AEM codebase in five days"
seo_title: "AEM Code Review Checklist: A Five-Day Audit"
description: "A practical five-day AEM health check for code, Dispatcher, indexes, pipelines and content, with an evidence-based risk register."
ai_summary: "A five-day AEM codebase audit samples the deployed version, code, package boundaries, Dispatcher, representative queries, delivery pipelines and authoring workflows. It ranks evidenced risks by impact and likelihood, records unknowns separately, and ends with an owned remediation backlog rather than a verdict based on code scanning alone."
date: 2027-01-26 10:00:00 +0530
category: architecture
image: /assets/img/og/auditing-an-inherited-aem-codebase-in-five-days.png
tags: [AEM, Architecture, Code Review, Cloud Service, Technical Debt]
---

An inherited AEM codebase rarely comes with an accurate map of what runs in production. The repository may contain three old implementations of a component, while the actual risk is a Dispatcher rule added during the last campaign or an integration nobody owns.

Five days is enough to produce a useful, prioritized health check; it is **not** enough to certify security, accessibility, performance or compliance. This is a time-boxed review for a representative AEM as a Cloud Service application. Adapt the infrastructure checks for AEM 6.5 or Managed Services, and obtain explicit authorization before inspecting environments or running tests.

For a broader engagement, the [first-two-weeks architect playbook]({{ '/blog/2026/11/solution-architect-first-two-weeks/' | relative_url }}) covers stakeholder discovery; here the goal is a focused assessment of an existing implementation.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Start with the deployed commit and production symptoms**, not the oldest branch or a generic checklist.
- **Follow one important journey end to end:** browser, CDN, Dispatcher, AEM, dependencies and authoring.
- **Sample code, packages, configuration, queries, pipelines and content** against the same business journeys.
- **Rank impact and likelihood separately.** An unverified suspicion stays an unknown until someone supplies evidence.
- **Deliver owners, next actions and decision dates**, including what was not inspected. A green build is evidence, not a health certificate.

![Five-day AEM audit: establish scope, trace code, review delivery boundaries, sample runtime and content, then prioritize and hand over.]({{ '/assets/img/blog/auditing-an-inherited-aem-codebase-in-five-days/01-audit-flow.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Agree the boundaries before day one

Ask for read-only access to the relevant repositories, Cloud Manager pipeline history, documentation, sanitized logs, and a non-production author and publish environment. Get permission and a named contact for each environment. Do not copy production content, credentials, personal data or raw tokens into the report.

Record the date, deployment version, environments, branch or commit, sites, integrations and the reviewers involved. Select two or three critical journeys with an owner: for example, an anonymous page, a search or content-fragment request, and the author-to-publish path. If access is missing, record the gap and its effect on confidence instead of guessing.

## A five-day review plan

| Day | Focus | Evidence to collect | End-of-day output |
|---|---|---|---|
| 1 | Scope and deployment | Architecture, deployed commit, incident history, ownership, pipeline paths | System map, journey list, access gaps |
| 2 | Code and packages | Build, dependencies, representative components, integrations, package filters and OSGi configuration | Build and package findings tied to the deployed version |
| 3 | Public delivery and security | CDN and Dispatcher configuration, cache behavior, authentication and authorization boundaries | Reviewed route and cache scenarios, security questions for specialists |
| 4 | Runtime, queries and content | Sanitized errors, slow requests, query plans, indexes, author workflows and representative content | Measured examples and operational ownership gaps |
| 5 | Synthesis | Validate findings with owners; distinguish observed facts from hypotheses | Prioritized register, short readout, first actions and open questions |

This assumes one reviewer can reach the relevant material and meet the owners. A multi-site estate, multiple repositories or missing access may require a longer assessment. A fixed five-day deadline should narrow the sample, not inflate the claims.

## Day 1: map what is actually deployed

Identify the Cloud Manager program and environments, repository and branch for each pipeline, last successful deployment, supported releases and the owners of CDN, identity, AEM and external services. Compare the deployed revision with the code you can inspect. If you cannot establish that relationship, label the code review as a repository review rather than a production assessment.

Draw the request and publishing paths. Note which endpoints receive user-specific data, where content is cached, and where the team expects to find logs. Ask operations for a small, redacted sample of recurring incidents and authors for the last release that was difficult to publish.

## Day 2: inspect changeability and package boundaries

Build the relevant revision using the project's documented instructions. Record build failures and missing prerequisites; do not silently repair the environment and call the original build reproducible. Sample representative Sling Models, servlets, scheduled or asynchronous work, client libraries and tests. Look for large dependencies, hard-coded environment values, shared mutable state and unowned external calls. A suspicious pattern is a question to trace, not proof of a defect.

Review `filter.xml`, package types, embedded packages, service users and configuration placement. Adobe's [AEM project structure guidance](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/aem-project-content-package-structure) separates application and content packages and describes the container package. Check actual package contents and deployment behavior as well as filter roots.

Use the [filter.xml validator]({{ '/tools/content-package-filter-validator/' | relative_url }}) for an offline first pass and the [Cloud Service code checker]({{ '/tools/aem-cloud-code-checker/' | relative_url }}) to find patterns worth investigating. Neither is a replacement for the build, FileVault validation or a security review.

## Day 3: trace a request through delivery

For each sampled journey, document the expected public URL, methods, authentication state, cache policy and invalidation owner. Review Dispatcher filter and cache rules together with CDN behavior and application authorization. A rule that blocks an unexpected endpoint may reduce exposure; it does not prove the application's authorization is correct.

Test only approved scenarios in a non-production environment, including an intended request and a denied request. Check whether a personalized response could be served from a shared cache and whether cached and uncached responses have consistent headers. The [Dispatcher filter tester]({{ '/tools/aem-dispatcher-filter-tester/' | relative_url }}) can help examine pasted rules locally, but it does not simulate the whole CDN, Dispatcher and application stack. For confirmed findings, use the [defensive pen-test remediation checklist]({{ '/blog/2027/01/aem-pen-test-findings-and-how-to-fix-them/' | relative_url }}).

## Day 4: measure runtime and authoring friction

Choose a few slow or frequent requests from a time-bounded, sanitized sample. Record request context, response time, volume and the relevant deployment. For a representative JCR query, inspect the plan and observed behavior rather than adding an index because a tool suggested one. Oak chooses an index by estimated cost and may traverse content when no suitable index is available; Adobe's [indexing guidance](https://experienceleague.adobe.com/en/docs/experience-manager-learn/foundation/development/understand-indexing-best-practices) explains how to investigate.

The [Oak index generator]({{ '/tools/oak-index-generator/' | relative_url }}) can draft a definition for review, not determine the correct index for an unknown workload. Validate changes against representative data and Adobe's Cloud Service deployment guidance.

Sit with an author for one real, non-sensitive publishing journey. Record extra manual steps, failed workflows, missing content ownership and changes that are hard to reverse. Review pipeline history, test failures and how the team would redeploy a known-good change. The [Cloud Manager pipeline guide]({{ '/blog/2026/11/aem-cloud-manager-pipelines-quality-gates-rde-config-pipeline/' | relative_url }}) covers the delivery paths in more detail.

## Prioritize evidence, not a debt score

Use a simple rubric to start a conversation: **impact** and **likelihood**, each scored 1–3, with a separate confidence field. Impact 3 means a material security, availability or business consequence; likelihood 3 means the scenario is frequent or reasonably likely given the evidence. Agree the scale with the client. A score is not a probability or a substitute for specialist assessment.

| Example finding | Impact × likelihood | Confidence | First action |
|---|---:|---|---|
| A critical authoring journey repeatedly fails in the sampled release history | 3 × 2 = 6 | Medium: incident and pipeline evidence | Reproduce in stage with the authoring owner |
| A broad filter could expose an unused route | Not scored yet | Low: configuration only | Verify reachability and authorization safely |
| A rarely used component has duplicated styling | 1 × 1 = 1 | Medium: source review | Include in the next component cleanup |

The examples are illustrative, not findings about any particular site. Escalate a credible urgent security concern immediately rather than waiting for the final score or day-five readout.

For each actual finding capture: **observation, evidence and date, impact, likelihood, confidence, owner, proposed action, verification, decision date and status**. Keep risks, confirmed defects and unanswered questions distinct. Never include sensitive log contents when a redacted reference will do.

{% assign packages_post = site.posts | where: 'url', '/blog/2027/02/aem-filter-xml-repoinit-cloud-service/' | first %}
{% if packages_post %}For a deeper review of package ownership, see [packages, filters and repoinit]({{ packages_post.url | relative_url }}).{% endif %}

## Common mistakes

- **Scanning everything but tracing nothing.** A smaller sample connected to a real journey is more useful than a list of file counts.
- **Treating a warning as an exploit.** Confirm scope and impact with authorized specialists.
- **Judging an index by its name.** Compare an actual query plan and workload before proposing a change.
- **Reviewing code without the pipeline or content.** The problem may be a deployment configuration or an authoring workaround.
- **Hiding gaps.** Missing permissions or unavailable logs reduce confidence; they are part of the deliverable.
- **Assigning points without an owner.** A risk register only helps if someone can decide and verify the next step.

## The day-five readout

Present the system and sample reviewed, the top risks with evidence, immediate safeguards, proposed next actions and the work explicitly excluded. Separate remediation from larger modernization proposals, and agree who owns the next decision. Share the register with delivery, operations, security and authoring—not only the development lead.

An audit should make the next change safer, not produce a reassuring score. If you need help planning an AEM health check, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [AEM Project Structure](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/aem-project-content-package-structure) (Adobe Experience League)
- [Enterprise Development Team Setup](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/using-cloud-manager/managing-code/enterprise-team-dev-setup) (Adobe Experience League)
- [Indexing best practices in AEM](https://experienceleague.adobe.com/en/docs/experience-manager-learn/foundation/development/understand-indexing-best-practices) (Adobe Experience League)
- [Dispatcher Security Checklist](https://experienceleague.adobe.com/en/docs/experience-manager-dispatcher/using/getting-started/security-checklist) (Adobe Experience League)
