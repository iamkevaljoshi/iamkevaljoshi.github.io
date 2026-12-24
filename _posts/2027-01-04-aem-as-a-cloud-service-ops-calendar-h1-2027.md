---
layout: post
title: "The AEM as a Cloud Service ops calendar for the first half of 2027"
seo_title: "AEM Cloud Service Ops Calendar: January to June 2027"
description: "Every dated change hitting AEM as a Cloud Service teams from January to June 2027: CDN IPs, log forwarding, Java 25, API removals and more, with actions."
ai_summary: "A dated calendar of what changes for AEM as a Cloud Service teams in the first half of 2027, checked against Adobe's pages on 24 December 2026. It covers the new CDN egress IPs on 11 January, log forwarding on 26 January, the AEM 6.5 service pack support date on 28 February, the removal of nine deprecated Java packages from 30 March with Cloud Manager pausing deployments on 27 April and failing them on 15 June, and the Java 25 runtime move, plus related compliance and AI dates. Each row says who is affected, what to do and where the date comes from, and where sources disagree the post says so."
date: 2027-01-04 18:40:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-as-a-cloud-service-ops-calendar-h1-2027.png
tags: [AEM, AEM as a Cloud Service, Cloud Manager, Java 25, Release Notes]
---

Most AEM as a Cloud Service deadlines are not hard to meet. They are hard to see. One sits in a release note, another in a deprecation page, a third in a log forwarding article, and nobody owns the job of putting them in one list.

This post is that list for January to June 2027. Each row says what changes, who is affected, what to do and where the date comes from. It is a calendar, not a deep dive: the detail lives in the posts I link. I also built a [deadline calendar tool]({{ '/tools/aem-deadline-calendar/' | relative_url }}) that reads the same data, filters it and exports it to your own calendar.

> **As of 24 December 2026.** Every date below was checked against the page named in its row on this day. Adobe moves dates, and some pages disagree, so the post says where they do. I review this post monthly and the `last_reviewed` date in the front matter shows the latest check.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **11 January 2027:** Adobe adds new CDN egress IP addresses. If you allowlist Adobe's IPs on an origin or a log destination, update the list first.
- **26 January 2027:** An enabled default log-forwarding block starts forwarding CDN logs too, for Amazon S3, Dynatrace and New Relic. Check your volumes and costs.
- **30 March 2027:** Nine deprecated Java packages leave the SDK. Cloud Manager pauses deployments that reference them from 27 April and fails them from 15 June.
- **Java 25:** lower environments move between January and April, and all environments in May. Java 21 is retired then.
- **28 February 2027:** support for the current AEM 6.5 service pack ends. This matters only if you are still on 6.5.
- **Plan against the earlier date** wherever two sources disagree.

## The calendar

Dates are in order. "Day" rows are single dates. "Month" rows have no day in Adobe's text, so I have not invented one.

| Date | What changes | Who is affected | What to do | Source |
|---|---|---|---|---|
| 1 Jan 2027 | Main duties under Colorado SB 26-189 start (for example developer documentation) | Teams shipping AI features to Colorado users | Ask legal whether the law applies to you | [Colorado legislature](https://leg.colorado.gov/bills/sb26-189) |
| 11 Jan 2027 | New Adobe-managed CDN egress IP addresses from 00:00 UTC | Anyone allowlisting Adobe CDN IPs on an origin, WAF or log target | Add the new addresses before the day, remove the old ones later | [2026.11.0 release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) |
| Jan to Apr 2027 | Sandboxes and lower environments (RDE, Dev) move to the Java 25 runtime | Every team with custom code | Build and test on Java 25 in a lower environment | [Release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) |
| 22 Jan 2027 | ETSI's target for citing EN 301 549 V4.1.1 under the EAA (secondary source, moved twice) | Teams selling into the EU | Treat as a soft date and plan for WCAG 2.2 | [Usable Access](https://usableaccess.io/en-301-549-eaa-citation-status.html) |
| 26 Jan 2027 | An enabled default log-forwarding block also forwards CDN logs for Amazon S3, Dynatrace and New Relic | Teams with log forwarding to those three | Review the default block and expected volume | [Log forwarding](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/log-forwarding) |
| 28 Jan 2027 | Planned date of the 2027.1.0 feature release | All teams | Read the release notes on the day | [Release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) |
| 31 Jan 2027 | SEBI accessibility audit and remediation deadline | SEBI-regulated entities in India | Confirm the audit and fixes are done | [SEBI circular](https://www.sebi.gov.in/sebi_data/attachdocs/oct-2026/1793363799724.pdf) |
| 1 Feb 2027 | Bing starts honouring the AI-training token | Publishers who want to opt out of training | Decide and publish your preference | [Bing blog](https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/) |
| 28 Feb 2027 | Support for the current AEM 6.5 service pack ends (18 months from release) | Teams still on AEM 6.5 | Install the latest service pack or plan the move | [KB ka-42541](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-42541) |
| 1 Mar 2027 | Deadline to publish Bing grounding preferences | Publishers | Publish your preference | [Bing blog](https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/) |
| 30 Mar 2027 | Nine deprecated Java packages removed from the SDK; cloud environments not affected that day | Teams with code or dependencies that use them | Fix local builds against the new SDK | [Deprecation page](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/deprecated-removed-features) |
| 31 Mar 2027 | The 2026.11.0 notes give this date for the same removal | Same | Plan for 30 March, the earlier date | [2026.11.0 release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) |
| 27 Apr 2027 | Cloud Manager pauses deployments that reference the deprecated APIs | Same | Remove the references; resuming a paused run is possible but not advised | [Deprecation page](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/deprecated-removed-features) |
| May 2027 | All environments, including staging and production, move to Java 25; Java 21 runtime retired | Every team with custom code | Have a green Java 25 pipeline in Dev well before | [Release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) |
| 31 May 2027 | National publication date (DOP) of EN 301 549 V4.1.1; not a citation date | Teams selling into the EU | Do not read it as an enforcement date | [NDA Ireland](https://nda.ie/news/en301549-published) |
| 15 Jun 2027 | Cloud Manager fails deployments that reference the deprecated APIs | Same | Nothing new can reach production until fixed | [Deprecation page](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/deprecated-removed-features) |

Later dates worth a diary entry: removal from new AEM releases on 18 October 2027, EU AI Act stand-alone high-risk duties on 2 December 2027 and the end of AEM 6.5 extended support in February 2028 for customers with approved extended support.

A few points are worth knowing about the sources.

- **The API removal has two dates.** The 2026.11.0 notes say 31 March 2027. The deprecation page says 30 March.
- **Log forwarding has two dates.** The log forwarding article says 26 January 2027. The release notes tie general availability of CDN log forwarding for these destinations to the planned 2027.1.0 release on 28 January. Plan for the 26th.
- **Java 25 has no day.** Adobe gives "January to April" for lower environments and "May" for all environments. I have not found a more precise date.

For the full Java detail, read my post on the {% include post-link.html url="/blog/2027/01/aem-2027-code-deadlines-java-25-deprecated-api-removal/" text="2027 code deadlines" date="22 January" %}.

## What to do this week, by month

### January

- Compare Adobe's new CDN egress IPs with every allowlist you keep (origin firewall, WAF, SIEM or log target) before 11 January. My [CDN YAML post]({{ '/blog/2026/11/aem-cloud-service-cdn-yaml-headers-proxy-redirects/' | relative_url }}) and [go-live checklist]({{ '/blog/2026/11/aem-go-live-checklist/' | relative_url }}) cover the context.
- Before 26 January, open your log-forwarding configuration and see whether an enabled default block will start sending CDN logs. The {% include post-link.html url="/blog/2027/01/observability-on-aem-cloud-service-log-forwarding-cdn-logs-alerts/" text="observability post" date="8 January" %} explains the setup.
- Run `mvn dependency:tree` on each module and note any of the nine deprecated packages. Use the [Java 25 readiness tool]({{ '/tools/aem-java25-readiness/' | relative_url }}).
- Read the 2027.1.0 release notes on 28 January 2027, the planned release day. Lower environments move to Java 25 during January to April 2027.
- If you are SEBI-regulated, confirm accessibility fixes are done by 31 January 2027. EU sellers: ETSI's soft target for citing the new standard is 22 January 2027, so keep planning for WCAG 2.2.
- If you publish a robots.txt, decide your Bing AI-training preference before 1 Feb 2027.

### February

- Move one lower environment to a Java 25 build and run your tests. A JDK 25 build opts the environment in, so do this on purpose.
- If you are on AEM 6.5, confirm which service pack you run before 28 February 2027. The {% include post-link.html url="/blog/2026/12/aem-6-5-lts-or-aem-as-a-cloud-service-how-to-decide/" text="6.5 or Cloud Service decision post" date="25 December" %} covers the choice.
- Publish your Bing grounding preference before 1 Mar 2027.

### March

- Have the deprecated packages out of your code or embedded in your own bundle before 30 March 2027. Adobe's advice is to stop using the API; where you need the function, replace it or embed the library.
- Run a full pipeline against the latest SDK. See my post on [Cloud Manager pipelines]({{ '/blog/2026/11/aem-cloud-manager-pipelines-quality-gates-rde-config-pipeline/' | relative_url }}).

### April

- Deploy the clean build to every environment before Cloud Manager starts pausing runs on 27 April 2027.
- Check that your lower environments have run on Java 25 for at least a few weeks.

### May

- Plan the May Java 25 move for staging and production with a change freeze, a rollback plan and a smoke test list. Adobe's notes say lower environments can temporarily roll back to Java 21, so do not assume the same for production.
- Remember the national publication date for EN 301 549 V4.1.1, 31 May 2027, is not a citation date.

### June

- Treat 15 June 2027 as a hard stop: from then a pipeline that references the deprecated APIs fails, and you cannot release new code to production.

## What I could not date

- **JWT credentials.** Adobe's deprecation page lists AEM Developer Console JWT credentials as deprecated and replaced by server-to-server OAuth credentials, with no removal date declared. I have left it out of the calendar rather than guess. Move your integrations anyway.
- **India's DPDP Rules.** Secondary commentary points to 13 May 2027 for most of the Rules to apply, but I could not fetch the Gazette text to confirm, so it is not in the table. Check the official text.
- **The AEM 6.5 core support end.** KB ka-42541 says on-premise core support is planned to end "by February 2027". That is not a day, so the table uses the service pack date.

## FAQ

**Which date wins when two Adobe pages disagree?**
The earlier one. For the API removal that is 30 March, for log forwarding 26 January.

**Does anything break on 30 March in production?**
Adobe says existing cloud environments are not affected that day. The risk is your local build and then Cloud Manager from 27 April.

**Can I export these dates to my calendar?**
Yes. The [deadline calendar tool]({{ '/tools/aem-deadline-calendar/' | relative_url }}) downloads an .ics file in your browser. Nothing is uploaded.

**How often is this updated?**
Monthly. If a date moves, the post and the tool change together because they share one data file.

## Closing thought

Not one of these dates is difficult. Put them in a shared calendar today and the work becomes ordinary sprint work instead of a surprise.

Want help planning the Cloud Service work for the first half of 2027? [Get in touch](/contact/).

### References

- [Current release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) (Experience League)
- [AEM as a Cloud Service 2026.11.0 release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) (Experience League)
- [Deprecated and removed features and APIs](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/deprecated-removed-features) (Experience League)
- [Log forwarding](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/log-forwarding) (Experience League)
- [AEM 6.5 support KB ka-42541](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-42541) (Experience League)
- [SEBI circular of 30 October 2026](https://www.sebi.gov.in/sebi_data/attachdocs/oct-2026/1793363799724.pdf) (SEBI)
- [EN 301 549 V4.1.1 published](https://nda.ie/news/en301549-published) (NDA Ireland)
- [Bing: your content, your choice](https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/) (Bing blog)
- [Colorado SB 26-189](https://leg.colorado.gov/bills/sb26-189) (Colorado General Assembly)
