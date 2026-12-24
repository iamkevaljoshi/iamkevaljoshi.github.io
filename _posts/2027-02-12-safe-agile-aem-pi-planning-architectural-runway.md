---
layout: post
title: "SAFe on an AEM programme: PI planning, enablers and an architectural runway that works"
seo_title: "SAFe for AEM: PI Planning and Architectural Runway"
description: "A practical guide to planning AEM delivery across teams: capacity, architectural runway, enablers, dependencies and measurable outcomes."
ai_summary: "On an AEM programme using SAFe, PI planning connects business objectives to team capacity, dependencies and the technical prerequisites needed to deliver. A useful architectural runway is funded and tested incrementally through owned enablers, with evidence of readiness and explicit follow-up on unresolved risks."
date: 2027-02-12 10:00:00 +0530
last_reviewed: 2026-12-24
category: architecture
image: /assets/img/og/safe-agile-aem-pi-planning-architectural-runway.png
tags: [SAFe, AEM, Solution Architecture, Delivery, PI Planning, Technical Debt]
---

A campaign looks like one feature on a roadmap. Delivering it may require a new AEM component, an identity decision, consent handling, an integration with product data, a performance test and a release through a shared pipeline. If those dependencies surface only after development starts, the teams do not have a feature problem; they have a planning problem.

SAFe can make that work visible, but only if the planning event produces decisions rather than a wall of sticky notes. This is a practical way to apply its planning and architecture concepts to an AEM programme. It is an adaptation for a fictional programme, not an official SAFe implementation guide or a claim that every programme needs the same team structure.

The practices here are those of Core SAFe, the name Scaled Agile now uses for its existing operating model. Scaled Agile also unveiled AI-Native SAFe in June 2026, which was in early access at launch. This post does not cover it, and it does not depend on a particular SAFe version.

For the discovery that precedes a programme plan, see the [solution architect's first two weeks]({{ '/blog/2026/11/solution-architect-first-two-weeks/' | relative_url }}). For the deployment mechanics, see [Cloud Manager pipelines and quality gates]({{ '/blog/2026/11/aem-cloud-manager-pipelines-quality-gates-rde-config-pipeline/' | relative_url }}).

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Plan outcomes, not just component tickets.** Tie each significant feature to an observable business result and its technical prerequisites.
- **Bring realistic capacity.** Account for leave, support and operational work before committing feature delivery; do not compare story points between teams.
- **Invest in the architectural runway incrementally.** An enabler earns its place by removing a specific uncertainty or making a near-term outcome possible.
- **Make dependencies explicit.** Name provider, consumer, required date, evidence and fallback; a line on a board is not an agreement.
- **Give the platform team a product backlog.** Shared pipelines, observability and reusable capabilities need owners and service expectations.
- **Review integration continuously.** A plan is a forecast that needs updating when reality changes, not a promise that uncertainty disappears.

![PI planning cycle: business outcomes and realistic capacity feed team plans, architectural enablers and dependency agreements; integrated evidence informs the next planning cycle.]({{ '/assets/img/blog/safe-agile-aem-pi-planning-architectural-runway/01-planning-cycle.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## What PI planning needs to decide

In SAFe, teams working together on an Agile Release Train (ART) use PI planning to align on upcoming objectives and coordinate work. The [SAFe PI Planning Facilitator's Guide](https://framework.scaledagile.com/wp-content/uploads/2026/03/SAFe-PI-Planning-Facilitators-Guide.docx.pdf) describes aligning to business goals, considering capacity and exposing cross-team dependencies. The ceremony alone does not give a team capacity, remove dependencies or make an integration safe.

The useful questions for an AEM programme are:

1. **What result matters?** For example, authors can publish a product page in a second market without a developer.
2. **What has to be true first?** A content model, translation workflow, product-data contract, permissions and publishing path may all be prerequisites.
3. **Which team owns each outcome?** The owner of a dependency must agree to its scope and date, not just appear on another team's board.
4. **How will we know it works?** Agree on an integrated demonstration and a measurable acceptance condition.
5. **What happens if an assumption fails?** Record a fallback or decision date, not an unsupported promise.

## Prepare before the planning event

Product management brings a prioritized set of outcomes and business context. Teams bring their expected capacity, operational commitments, known constraints and questions. The system architect or equivalent brings a concise architecture vision: relevant decisions, near-term technical risks, the current runway and candidate enablers. The release train engineer or facilitation lead coordinates the planning process and makes unresolved issues visible.

For an AEM programme, the pre-work is often concrete:

| Input | Useful evidence | Question to resolve |
|---|---|---|
| Campaign or product objective | Desired market, audience and release window | What is the smallest usable outcome? |
| Content and authoring | Representative content, author workflow and locale needs | Can an author complete the journey without a workaround? |
| Integrations | Owned API contract, data classification and failure behavior | Who provides test data and what happens when the service is unavailable? |
| Platform and delivery | Environment access, pipeline paths and test history | Can all teams integrate and deploy in time? |
| Quality and operations | Availability, accessibility, performance and support expectations | How will each requirement be measured? |

Raise unresolved access and ownership gaps before the event; keep them on the risk list if they remain open. A diagram without an owner is not a dependency agreement.

## Use a runway that serves the next outcomes

Architectural runway is the existing technical foundation that lets teams deliver upcoming value without a disruptive redesign. It is not a separate phase in which architects finish the whole platform before any feature can start. Scaled Agile describes the runway as a continuing investment rather than a one-off exercise in its [architecture discussion](https://framework.scaledagile.com/blog/how-connecting-safe-competencies-accelerates-value-realization).

An enabler is useful when it closes a named gap in that foundation or reduces a specific uncertainty. Write it so a team can finish and demonstrate it:

| Upcoming outcome | Candidate enabler | Evidence of readiness | Owner and dependency |
|---|---|---|---|
| Publish product pages | Prove the product-data contract and failure behavior | A tested contract and an agreed fallback for unavailable data | Integration team with product-system owner |
| Launch a second market | Prove locale and translation flow for one template | An author publishes and reviews a representative localized page | Content team with translation provider |
| Release safely | Exercise the required pipeline and test path | A small change passes the agreed non-production checks | Platform team with application teams |
| Meet performance objectives | Establish measurements on a representative page | Baseline, target and repeatable test agreed with the owner | Experience team with operations |

These are examples, not mandatory SAFe artifacts or universal AEM requirements. An exploratory spike might end with a decision and evidence; an implementation enabler should also say what is operational and how the consuming feature can use it. If an enabler cannot name a consumer, measurable risk or near-term decision, question its priority.

## Model capacity without manufacturing certainty

Use the team's own historical throughput and account for leave, support, incidents and integration work. Do not add story points across teams or treat an estimate as a guarantee. A shared capacity model is useful only when its assumptions are visible.

For a simple **illustrative** calculation, suppose one team has 80 available person-days in a planning period. It reserves 20 for leave, support and other known work, leaving 60 for planned delivery. The team forecasts 40 for features, 12 for enabling work and 8 for uncertainty: **40 + 12 + 8 = 60 person-days**. This is a planning conversation, not a prescribed allocation, a velocity conversion or a guarantee. Work that spans teams needs each team's own capacity and agreement.

If incident load rises, the team revisits the forecast with product and delivery leads instead of quietly consuming the integration or quality budget. Track capacity used against the actual outcome; do not optimize for a target percentage of enabler work.

## Turn dependencies into agreements

Take the product-data example. A feature team needs an API before it can complete a page. An arrow on the plan says little. A useful agreement records:

- **Consumer and provider:** named teams and decision-makers.
- **Need:** fields, schema version, authentication, rate expectations and sample data.
- **Date and evidence:** when a tested interface or agreed stub will be available.
- **Failure behavior:** what the page does if the data is missing or the service times out.
- **Fallback and escalation:** who decides whether to reduce scope, sequence differently or accept delay.

A stub enables early UI work but does not prove that the real service, permissions and network path work. Schedule an integrated test before the end of the planning period and involve the people who will operate the connection. For broader choices about integration boundaries, see [integrating AEM with everything else]({{ '/blog/2026/12/integrating-aem-app-builder-io-events-api-mesh-edge-functions/' | relative_url }}).

## Treat the platform team as a product team

A shared AEM platform can enable multiple teams, but it can also become a queue that blocks them. Give it a visible backlog, an owner, a way to request changes and a clear statement of what it supports. Typical capabilities include deployment paths, shared component foundations, logging and access patterns—not ownership of every application team's business logic.

Clarify who owns the shared pipeline and who can make application changes. Adobe documents that a [production pipeline](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/using-cloud-manager/cicd-pipelines/configuring-production-pipelines) deploys to stage before production, with approval. The exact pipeline arrangement, environments and permissions must be checked for the programme. A separate [config pipeline](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/operations/config-pipeline) has its own deployment scope; do not assume all changes follow the same route.

Measure platform effectiveness by consumer outcomes: time to obtain access, time to validate a change, recurring deployment failures and the age of blocked dependencies. Baseline first and choose targets with the teams. A platform team is succeeding when consumers can deliver safely with less waiting, not when it has created the most reusable libraries.

## During and after planning

During team breakouts, sequence feature and enabler work against actual capacity. Review cross-team dependencies with both sides present. Record risks with an owner and a next decision date, and make uncertainty visible in the objectives. An integration demonstration, not a slide reporting that each team is “green”, should prove the flow works.

After planning, review dependency dates and risks frequently enough to act. When a contract changes or capacity disappears, bring the affected teams and product owner together to replan. Review operational incidents and author feedback alongside feature progress; both can change the next set of priorities.

## Common mistakes

- **A platform-first programme with no consumers.** Build enough runway for the next outcomes, and test it with a real consuming team.
- **Every piece of technical work is labelled an enabler.** Explain its consumer, risk and evidence instead of using the label to avoid prioritization.
- **Architecture becomes a handoff.** Decisions need collaboration with the people building, operating and authoring the experience.
- **Dependencies are assigned without a provider's agreement.** A date on a board is not a commitment from the other team.
- **Testing is left to the last iteration.** Integrate early enough to discover authentication, data and performance problems.
- **A plan is mistaken for a fixed contract.** Make changes and their impact visible when assumptions fail.

## Closing thought

The point of PI planning on an AEM programme is not to make uncertainty disappear. It is to give teams a shared outcome, enough technical runway and a way to make the next decision before a dependency becomes a release incident.

If you are planning an AEM programme or a shared delivery platform, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [SAFe PI Planning Facilitator's Guide](https://framework.scaledagile.com/wp-content/uploads/2026/03/SAFe-PI-Planning-Facilitators-Guide.docx.pdf) (Scaled Agile)
- [AI-Native SAFe is the operating model for the AI-native organization](https://framework.scaledagile.com/blog/ai-native-safe-is-the-operating-model-for-the-ai-native-organization) (Scaled Agile, June 2026)
- [How Connecting SAFe Competencies Accelerates Value Realization](https://framework.scaledagile.com/blog/how-connecting-safe-competencies-accelerates-value-realization) (Scaled Agile)
- [Add a Production Pipeline](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/using-cloud-manager/cicd-pipelines/configuring-production-pipelines) (Adobe Experience League)
- [Use Config Pipelines](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/operations/config-pipeline) (Adobe Experience League)
