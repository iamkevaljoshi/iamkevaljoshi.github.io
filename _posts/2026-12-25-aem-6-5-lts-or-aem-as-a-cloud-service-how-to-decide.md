---
layout: post
title: "AEM 6.5 LTS or AEM as a Cloud Service: how to decide in 2027"
seo_title: "AEM 6.5 LTS vs AEM as a Cloud Service: How to Decide (2027)"
description: "Choosing between AEM 6.5 LTS and AEM as a Cloud Service for 2027: Adobe's published support dates, service pack cadence, a scoring framework and a 3-year view."
ai_summary: "As of late 2026, Adobe's published dates frame the choice for AEM 6.5 estates. Support for AEM 6.5 on Managed Services ended by 31 August 2026 and on-premise core support is planned to end by 28 February 2027; AEM 6.5 LTS is Adobe's path for both. AEM 6.5 LTS reached general availability on 7 March 2025, includes 6.5 service packs up to SP22, supports Java 17 and Java 21, and will be the 6.5 branch that receives new features. Its roadmap lists service packs SP4 on 18 February 2027, SP5 on 20 May 2027, SP6 on 19 August 2027 and SP7 on 18 November 2027, with security fixes only for the latest service pack. Moving from 6.5 to LTS removes some legacy features and needs testing, and I could not find an explicit end-of-support date for LTS itself. AEM as a Cloud Service delivers monthly features and twice-monthly maintenance and requires staying current, with constraints such as no custom run modes, no reverse replication and ephemeral disks. The decision depends on time horizon, required capabilities, customisation debt and operating capacity."
date: 2026-12-25 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-6-5-lts-or-aem-as-a-cloud-service-how-to-decide.png
tags: [AEM 6.5 LTS, AEM as a Cloud Service, Cloud Migration, Architecture, Support Lifecycle, Managed Services]
---

The question I hear most often from teams on AEM 6.5 is: "Do we go to 6.5 LTS or straight to Cloud Service?" It is the right question to ask and the wrong way to put it. It treats two quite different things as interchangeable upgrades. One is a new version of a platform you run. The other is a service someone else runs, on a release cadence you do not control.

The right framing is a decision with a time horizon, a capability list and an honest view of your own code. This post sets out what Adobe has published about dates, what AEM 6.5 LTS is and is not, what AEM as a Cloud Service requires of you, and how I score the options. It also lists the questions I could not answer from public sources, because those are the questions to take to your Adobe account team.

Facts below are as of 30 November 2026, from Adobe's release roadmap and the AEM 6.5 LTS FAQ. Support dates are Adobe's plans and can change, so check them again before you commit. If you have already decided to move, my [migration playbook]({{ '/blog/2026/11/aem-on-premise-and-managed-services-to-aem-as-a-cloud-service-migration/' | relative_url }}) covers how.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **The dates are close.** Adobe's roadmap says AEM 6.5 support on **Managed Services ended by 31 August 2026**, and on-premise **core support is planned to end by 28 February 2027**. AEM 6.5 LTS covers both paths.
- **LTS is a real upgrade, not a patch.** It reached general availability on 7 March 2025, supports **Java 17 and Java 21**, removes some legacy features, and will be the 6.5 branch that receives new features.
- **LTS has a service-pack cadence of its own.** Delivered: SP1 (August 2025), SP2 (February 2026) and SP3 (August 2026). Planned: SP4 (18 February 2027), SP5 (20 May 2027), SP6 (19 August 2027) and SP7 (18 November 2027). Security fixes are only for the latest service pack.
- **I could not find a written end-of-support date for LTS itself.** Ask Adobe for it in writing, because it decides whether LTS is a destination or a bridge.
- **Cloud Service is continuous delivery.** Monthly feature releases, two maintenance releases a month, and a requirement to stay current. It also has code constraints that surface late if you ignore them.
- **Some capabilities exist only on Cloud Service,** for example AEM Eventing and Brand-Aware Metadata. Others, like App Builder extensibility, also work with 6.5.
- **Decide by four things:** time horizon, required capabilities, customisation debt and operating capacity. Cost is the fifth, and it is a result, not an input.

## What Adobe has published

| Item | What Adobe says | Source |
|---|---|---|
| AEM 6.5 on **Managed Services** | Support ends by **31 August 2026** | Release roadmap |
| AEM 6.5 **on premise** | Core support currently planned to end by **February 2027** (the FAQ says Adobe will support 6.5 until 28 February 2027) | Release roadmap, LTS FAQ |
| AEM 6.5 LTS role | "Covers both paths" (Managed Services and on premise) | Release roadmap |
| AEM 6.5 LTS GA | **7 March 2025**; includes 6.5 service packs up to SP22 | LTS release notes |
| Java | Supports **Java 17 and Java 21**; these are the recommended versions | LTS release notes |
| Future features | LTS "will be the AEM branch that receives new AEM features and innovations" | LTS FAQ |
| Direct upgrade | Yes, from AEM 6.5 to any LTS service pack | LTS FAQ |
| Removed features | Backward compatibility is the aim, but some legacy features and artifacts are removed; use the AEM Analyzer to assess impact | LTS FAQ |
| LTS service packs | SP1 28 Aug 2025, SP2 19 Feb 2026, SP3 20 Aug 2026 (all activated); SP4 18 Feb 2027, SP5 20 May 2027, SP6 19 Aug 2027, SP7 18 Nov 2027 (targets) | Release roadmap |
| Patch policy | Adopt each service pack as it appears and plan for quarterly updates; security fixes only for the latest service pack | Release roadmap |

One more date, from Adobe's English lifecycle article (KB ka-42541, updated 10 December 2026): extended support for AEM 6.5 runs until February 2028, but only if you have approved extended support. Each service pack is supported for up to 18 months from its release, until 28 February 2027. The article says 6.5.26.0 (SP26) is the last supported service pack for 6.5, and that under extended support security fixes are only available on that last service pack.

![Support timeline from January 2026 to December 2028 comparing AEM 6.5 on Managed Services and on premise, AEM 6.5 LTS with its service packs, and AEM as a Cloud Service with continuous delivery, and listing the questions to ask Adobe]({{ '/assets/img/blog/aem-6-5-lts-or-aem-as-a-cloud-service-how-to-decide/01-support-timeline.svg' | relative_url }}){: width="1200" height="540" loading="lazy" decoding="async"}

## What is still unclear

Three gaps, each worth a written answer from Adobe.

1. **The support end date for AEM 6.5 LTS.** I could not find one in the English documentation I opened. The roadmap lists service packs through November 2027, and the FAQ says LTS is the branch that will receive new features, but neither is a lifecycle statement. Without it you cannot say whether LTS buys you three years or ten.
2. **Extended support for 6.5 and how it applies to your contract.** Adobe's English KB says extended support runs to February 2028 if it has been approved, with security fixes only on SP26. Whether and how you access it depends on your agreement.
3. **The Managed Services position after 31 August 2026.** The date has passed. If you are an AMS customer, your contractual position, any extension and the migration support you are entitled to are questions for your account team now, not in 2027.

## What AEM 6.5 LTS is

LTS is the 6.5 code base with fixes, enhancements and, importantly, Java 17 and Java 21 support. Adobe distributes Java 17 and 21 maintenance updates for AEM-related projects when they are not publicly available from Oracle. For many on-premise estates the Java version is the real driver, because Java 11 and older runtimes are the reason their security posture is weak.

What an upgrade involves, from Adobe's documentation:

- **A real upgrade project.** The FAQ says to review the release notes, use the AEM Analyzer to assess the complexity, plan time and resources, and use Adobe enablement sessions. Backward compatibility is the aim, but "some legacy features and artifacts have been removed".
- **A direct path.** You can go from 6.5 to any LTS service pack without an intermediate step.
- **Quarterly service packs thereafter.** Adobe asks you to plan for them, and security fixes are only in the latest, so staying current is a recurring cost, not a one-off.

What LTS does **not** give you is the platform model of Cloud Service: you still run the instances, size them, patch the operating system and plan disaster recovery, whether on your own infrastructure or yours-plus-partner.

## What AEM as a Cloud Service requires of you

The cost side of Cloud Service is not only licence. It is a different operating model, and a set of constraints that come from Adobe's development guidelines:

- **You stay current.** New features arrive monthly and maintenance twice a month. Adobe warns that versions more than six months old need scheduled updates with Adobe's assistance, and that it can deactivate pipelines for programs that do not update.
- **Cluster-aware code.** More than one instance always runs, instances can be replaced at any time, and old and new code run in parallel during updates. I cover the consequences for background work in the [Sling Jobs post]({{ '/blog/2026/12/aem-cloud-service-sling-jobs-resumable-background-work/' | relative_url }}).
- **No custom run modes, no reverse replication, no custom replication agents, no Classic UI customisation, no native binaries.** Each is a finding to look for in your estate.
- **Ephemeral file system.** Do not write persistent state to disk.
- **Immutable and mutable content split.** Code and content deploy in different ways. See the post on {% include post-link.html url="/blog/2027/02/aem-filter-xml-repoinit-cloud-service/" text="packages and repoinit" date="9 February" %}.
- **Runtime changes you do not schedule.** The 2026.11.0 and 2026.12.0 release notes carry plan-ahead notices for Java API deprecations and a Java 25 runtime upgrade. At the time of writing (December 2026), lower environments move to Java 25 from January to April 2027, and staging and production in May 2027.

In exchange you get no upgrade projects, elastic scale, a managed CDN and WAF, and the features that are built for the Cloud Service.

### Capabilities that depend on the platform

| Capability | Where it is available (per Adobe documentation) |
|---|---|
| **AEM Eventing** (events to Adobe I/O) | AEM as a Cloud Service only, not on premise or Managed Services |
| **Brand-Aware Metadata** | AEM as a Cloud Service |
| **Content Hub** | AEM Assets as a Cloud Service |
| **Edge Functions** | AEM as a Cloud Service and Edge Delivery Services |
| **App Builder extensibility** | AEM as a Cloud Service, and Adobe documents an App Builder path for AEM 6.5 too |
| **Content Advisor browser extension** | Works with Cloud Service, Managed Services and on-premise AEM |

If your roadmap depends on the first four, the question is less "LTS or cloud" and more "when do we move", because LTS does not unlock them. For what those features mean in practice, see [AI metadata in AEM Assets]({{ '/blog/2026/12/ai-metadata-aem-assets-brand-aware-metadata-smart-tags-content-hub/' | relative_url }}) and [integrating AEM with everything else]({{ '/blog/2026/12/integrating-aem-app-builder-io-events-api-mesh-edge-functions/' | relative_url }}).

## A scoring framework

I score the options on five dimensions, weighted by the client's priorities. The weights below are examples, so agree your own before anyone scores.

| Dimension | Weight (example) | Questions |
|---|---|---|
| **Time horizon and risk** | 25 | How long must this platform serve? What happens if support ends? Can the business tolerate a second upgrade in 2028? |
| **Capability needs** | 25 | Which of the capabilities above, or others, are on the roadmap in the next 24 months? |
| **Customisation debt** | 20 | How much code relies on custom run modes, reverse replication, file system state, Classic UI, native libraries or replication agents? |
| **Operating capacity** | 15 | Do you have people and budget to run, patch, scale and secure instances, and to apply quarterly service packs? |
| **Cost and licensing** | 15 | Three-year view of licence, hosting, build and run for each path (use my [cost post]({{ '/blog/2026/11/real-cost-of-aem-licences-hosting-build-and-run/' | relative_url }}) and the TCO worksheet in it) |

Score each option from 1 to 5 per dimension, multiply by the weight and add up. The number is not the decision. Its value is that it forces the conversation about weights and evidence.

## The three-year view

I compare three paths. The comments are relative, because absolute effort depends on your estate.

| Path | What you do | Strength | Weakness |
|---|---|---|---|
| **A. LTS and stay** | Upgrade to 6.5 LTS in 2027 and adopt each service pack | Familiar platform, Java 17 or 21, keeps on-prem control | Does not unlock cloud-only capabilities. You keep running instances. The LTS lifecycle beyond 2027 is unconfirmed |
| **B. LTS now, cloud later** | Upgrade to LTS to stabilise, then migrate to Cloud Service in 2028 or later | Buys time if a cloud migration cannot start soon | Two projects, two test cycles. Part of the upgrade work is thrown away |
| **C. Straight to Cloud Service** | Run the migration programme during 2027 | One project, access to cloud-only capabilities, no more upgrades | Needs code remediation up front. The window before February 2027 is short, so you may need Adobe's written support position in the interim |

The honest rule of thumb: if you can start a migration within the next six months and expect to finish within 12 to 18, path C is usually cheapest over three years, because you avoid paying for an upgrade you will discard. If a cloud migration cannot realistically begin for a year or more, path B protects you from the support deadline, and path A makes sense only if you are confident you will stay on 6.5 LTS for years and Adobe has confirmed its lifecycle.

## A readiness check before you choose

Ten questions I ask in the first workshop. Each "yes" on the first six points towards Cloud Service being feasible; each "yes" on the last four points to risk.

1. Is your code in Git with an automated build?
2. Do you have no content-package-based deployment that writes to `/apps` and `/content` together?
3. Have you run the Best Practices Analyzer and reviewed the findings?
4. Are your customisations on Touch UI and standard extension points?
5. Do you integrate by HTTP, with no dependence on a fixed outbound IP or non-HTTP protocols (or can use advanced networking)?
6. Can the team work with a monthly platform cadence and automated testing?
7. Does any code write files to the local disk for later use?
8. Do you depend on reverse replication or custom replication agents?
9. Do you use custom run modes?
10. Do you have long-running background jobs that assume one stable instance?

Run the [migration estimator]({{ '/tools/aem-migration-estimator/' | relative_url }}) on a Best Practices Analyzer export to get a first effort view, and read the lesson on the [BPA and Repository Modernizer]({{ '/learn/aem/bpa-and-repository-modernizer/' | relative_url }}).

## Questions to take to Adobe

Put these in an email and ask for written answers:

1. What is the end-of-support date for AEM 6.5 LTS, and for each LTS service pack?
2. What is the extended support position for AEM 6.5 on our contract, and what does it cover?
3. For Managed Services customers: what is our position after 31 August 2026, and what migration support are we entitled to?
4. Which cloud-only features are on the roadmap for LTS, if any?
5. Which migration tooling and funded assistance is available if we commit to Cloud Service in the next six months?
6. What are the licence implications of moving to Cloud Service for our current entitlements?

## Mistakes I keep seeing

- **Treating LTS as a destination without a lifecycle.** Get the support dates in writing.
- **Underestimating the LTS upgrade.** Java 17 or 21, removed features and service packs are real work.
- **Doing LTS and cloud back to back** without needing to.
- **Ignoring Cloud Service constraints until late.** Run the analyzer early, and keep code fixes separate from migration mechanics.
- **Comparing licence only.** Operating effort and upgrade cadence are part of the cost.
- **Assuming Managed Services will extend.** The published date passed on 31 August 2026.
- **Delaying the decision.** Waiting until February 2027 leaves no room for either path.

## For AEM teams

If you are on AEM 6.5 today: pull the support dates for your exact hosting model, run the Best Practices Analyzer, score the three paths with your own weights, and send the six questions to Adobe this week. If the migration answer is yes, plan it for the first half of 2027. If the answer is LTS, plan the Java and code work now, because the service-pack cadence starts in February.

{% assign strangler_post = site.posts | where: 'url', '/blog/2027/03/incremental-aem-migration-strangler-canary/' | first %}
{% if strangler_post %}For an incremental transition, see [strangler routing and canary migration]({{ strangler_post.url | relative_url }}).{% endif %}

## Closing thought

LTS and Cloud Service are not two versions of the same thing. One is a longer life for a platform you operate. The other is a different way of buying and running AEM. Neither is wrong, but only one of them fits a given estate, and the fit depends on dates, capabilities and code you can measure. Start with the dates, put your open questions to Adobe in writing, and let the scoring conversation do its job.

If you are weighing this decision and want an independent view, [get in touch](/contact/).

### References

- [Experience Manager releases roadmap](https://experienceleague.adobe.com/en/docs/experience-manager-release-information/aem-release-updates/update-releases-roadmap) (Adobe Experience League, updated 25 November 2026)
- [AEM 6.5 LTS frequently asked questions](https://experienceleague.adobe.com/en/docs/experience-manager-65-lts/content/release-notes/faq) (Adobe Experience League, updated 29 September 2026)
- [Release notes for Adobe Experience Manager 6.5 LTS](https://experienceleague.adobe.com/en/docs/experience-manager-65-lts/content/release-notes/service-pack/ga) (Adobe Experience League)
- [AEM 6.5 on-premise support timeline and service pack policy](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-42541) (Adobe knowledge base, updated 10 December 2026)
- [AEM as a Cloud Service development guidelines](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/development-guidelines) (Adobe Experience League)
- [2026.11.0 release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) (Adobe Experience League)
- [AEM Eventing overview](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/overview) (Adobe Experience League)
- [Extending Adobe Experience Manager as a Cloud Service using App Builder](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/configuring-and-extending/app-builder/extending-aem-with-app-builder) (Adobe Experience League)
