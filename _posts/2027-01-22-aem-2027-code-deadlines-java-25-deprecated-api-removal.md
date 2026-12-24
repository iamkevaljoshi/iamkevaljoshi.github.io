---
layout: post
title: "The 2027 AEMaaCS code deadlines: Java 25 and the deprecated API removal"
seo_title: "AEMaaCS 2027 Deadlines: Java 25, Deprecated APIs"
description: "Two code deadlines hit AEM as a Cloud Service in 2027: the Java 25 runtime and the removal of nine deprecated Java packages. Dates, checks and a plan."
ai_summary: "AEM as a Cloud Service has two code deadlines in 2027. The runtime moves from Java 21 to Java 25 (lower environments January to April, all environments in May), and nine deprecated Java packages are removed from the SDK on 30 March 2027, with Cloud Manager pausing deployments from 27 April and failing them from 15 June. Adobe's pages give slightly different dates, so the post shows both, explains how to find transitive Guava and logging dependencies, how the java-version file differs from the compiler release, and what RDEs can and cannot test."
date: 2027-01-22 18:40:00 +0530
last_modified_at: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-2027-code-deadlines-java-25-deprecated-api-removal.png
tags: [AEM, AEM as a Cloud Service, Java 25, Cloud Manager, Maven]
---

Most AEM as a Cloud Service teams I talk to know that "Java 25 is coming". Fewer know that a second, separate deadline is sitting a few weeks earlier, and that it can stop a deployment on its own. The two are easy to blur together, because they appear in the same release notes and both involve Java.

This post separates them, gives the dates exactly as Adobe publishes them (they do not all agree), and shows how to find the code that will break before Cloud Manager does. It builds on my post on [running Cloud Manager pipelines well]({{ '/blog/2026/11/aem-cloud-manager-pipelines-quality-gates-rde-config-pipeline/' | relative_url }}), which has the pipeline background.

> **As of 24 December 2026.** Everything dated in this post was checked against Adobe's pages on this day: the 2026.11.0 and 2026.12.0 release notes, the "Deprecated and Removed Features and APIs" page (updated 15 December 2026) and the build environment page. Adobe has moved these dates before. Re-check the pages in the references before you plan a release around them.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Two separate deadlines.** The Java runtime moves from 21 to 25 during 2027. Separately, nine deprecated Java packages are removed from the SDK.
- **The package dates differ by source.** The 2026.11.0 notes say removal on 31 March 2027. Adobe's deprecation page, updated 15 December 2026 and newer, says SDK removal on 30 March, Cloud Manager pauses deployments on 27 April and fails them on 15 June, and removal from new AEM releases on 18 October 2027. Plan for 30 March.
- **The packages usually arrive indirectly.** Run `mvn dependency:tree` and look at transitive dependencies, not only your imports.
- **Three Java settings, not one.** The JDK that runs Maven, the compiler `release` and the runtime are different. A JDK 25 build opts the environment into the Java 25 runtime.
- **RDEs help, but do not replace a pipeline run.** They skip every quality gate.
- **Try the checker.** My [Java 25 readiness tool]({{ '/tools/aem-java25-readiness/' | relative_url }}) scans pasted Maven output in your browser.

## Two deadlines, not one

**The runtime move.** Per the 2026.12.0 release notes (the current release page on 24 December 2026): the SDK has supported the Java 25 runtime since 29 October 2026, and the runtime can be enabled per cloud environment since 20 November 2026. From January to April 2027 Adobe moves sandboxes and lower environments (RDE, Dev) to Java 25. In May 2027 all environments, including staging and production, follow.

**The API removal.** Adobe is removing a set of Java APIs it deprecated. This is the deadline that can stop a pipeline, so it is the one to plan first.

| Date | What happens | Source |
|---|---|---|
| 29 Oct 2026 | SDK supports the Java 25 runtime | Release notes |
| 20 Nov 2026 | Java 25 runtime can be enabled in cloud environments | Release notes |
| Jan to Apr 2027 | Sandboxes and lower environments move to Java 25 | Release notes |
| 30 Mar 2027 | The nine packages are removed from the SDK | Deprecation page (15 Dec 2026), 2026.12.0 notes |
| 31 Mar 2027 | Removal date as stated in the 2026.11.0 notes | 2026.11.0 notes |
| 27 Apr 2027 | Cloud Manager pauses deployments that reference them | Deprecation page |
| May 2027 | All environments move to Java 25; Java 21 runtime retired | Release notes |
| 15 Jun 2027 | Cloud Manager fails those deployments | Deprecation page |
| 18 Oct 2027 | Removed from new AEM releases | Deprecation page |

Adobe's page says existing cloud environments are not affected on the SDK removal day itself. What bites first is your local build against the new SDK, then the pipeline.

## What is on the list

The second set has nine rows on Adobe's page, each covering a package and its sub-packages:

- `org.bson`
- `com.github.jknack.handlebars`
- `org.apache.jackrabbit.webdav.client.methods`
- `com.day.cq.xss`
- `com.day.cq.wcm.commons.utils`
- `org.apache.tika`
- `org.apache.commons.fileupload`
- `opennlp.tools` (Adobe lists `opennlp.tools.chunker` and 18 sub-packages; I treat the whole `opennlp.tools` family as in scope, which you should confirm on Adobe's page)
- `com.day.cq.commons.predicate`

An earlier set is already enforced. Since 14 April 2026, pipelines that use APIs from it, such as Guava (`com.google.common`), log4j, Logback, Jetty and the MongoDB driver (`com.mongodb`), fail the Code Quality step. I have not reproduced Adobe's full list of fourteen packages here: take it from Adobe's page.

## Finding the problem before Cloud Manager does

### Your own imports

A plain search for the package names in `src` finds direct use. It is quick and worth doing first.

### Transitive dependencies

This is where most surprises hide. You never import `com.google.common`, but a library you depend on does, and the package ends up in your bundle's imports. Run:

```bash
mvn dependency:tree > tree.txt
```

Then search the file for the group IDs behind the packages: for example `com.google.guava`, `log4j`, `ch.qos.logback`, `org.apache.tika` and `commons-fileupload`. The tree shows which of your dependencies pulls each one in, so you can decide whether to upgrade that dependency, exclude the transitive one or replace it. Where you truly need a library, a common approach is to embed your own copy in your bundle instead of relying on the platform's. That is my suggestion, not a quote from Adobe, so check Adobe's page for the replacement it names for each package.

The [readiness checker]({{ '/tools/aem-java25-readiness/' | relative_url }}) does this scan for pasted tree output, a `pom.xml` or a list of imports. It matches text and a short list of Maven coordinates, so treat a clean result as "nothing found in what you pasted", not as proof.

### Build Analyzer

The AEM Analyser Maven plugin (`aemanalyser-maven-plugin`, Adobe's "Build Analyzer") runs locally the kind of checks that Cloud Manager runs on your content packages, using the Sling Feature Model analysers. The classic catch is a bundle that imports a package nothing exports. Adobe's build environment page also lists a minimum plugin version of 1.6.16 for Java 21 and 17 builds.

I could not confirm from Adobe's documentation that it reports the nine deprecated packages. Use it for what it is good at, and rely on your dependency tree and the Cloud Manager Code Quality report for this deadline.

## Java version drift

Three settings get mixed up, and drift between them causes most of the confusion I see:

| Setting | Where | What it controls |
|---|---|---|
| `.cloudmanager/java-version` | Git branch the pipeline builds | The JDK that runs Maven in Cloud Manager |
| `maven.compiler.release` | Your pom | The language and API level you compile to |
| Runtime | The environment | Java 21 now; Java 25 during 2027 |

Adobe's build environment page says the default JDK is 8u401, accepted values for the version file are `25`, `21`, `17` and `11`, anything else is ignored, and Adobe recommends 25. It also says building with JDK 25 opts the target environment into the Java 25 runtime, whatever the compiler target, and that deleting `AEM_JAVA_25_OPT_IN` does not undo that.

Drift looks like this: your laptop builds with JDK 21, the version file says 17, and the runtime is about to be 25. Each works, and together they hide problems. Pick a target for each, write it down and check all three in review. Adobe says a compiler `release` of 21 on a JDK 25 build keeps Java 21 compatibility and does not block the runtime opt-in.

If you move to 25, Adobe lists minimum versions: ASM 9.8, Groovy 4.0.27 and SPI Fly 1.3.8 for the runtime, and JaCoCo 0.8.14 for JDK 25 builds. The opt-in variable needs AEM release 28386 or later.

## What an RDE can and cannot tell you

An RDE is a good place to try the Java 25 runtime early, and the variable-based opt-in is runtime-only, so it needs no rebuild. Its limits matter here, though:

- RDE code skips every quality gate, so a clean RDE deployment says nothing about the Code Quality step that enforces the deprecated-API rules.
- Lower environments, RDEs included, are the first to move to Java 25 from January 2027, so your RDE may change runtime under you.
- Staging and production must be opted in separately and move later, so test there before May.

## A plan that fits in two sprints

1. **This sprint:** run the dependency tree, scan with the checker, list every hit with the dependency that brings it in.
2. **Next sprint:** replace, exclude or embed. Build against the newest SDK locally and fix compile errors before 30 March.
3. **Before the Cloud Manager dates:** run a pipeline to a dev environment and read the Code Quality report. Cloud Manager starts pausing deployments on 27 April, so a clean run before then is the aim.
4. **Before May:** pin the version file on purpose, test on Java 25 in a lower environment, and check the library minimums above.

{% include post-link.html url="/blog/2027/01/auditing-an-inherited-aem-codebase-in-five-days/" text="The five-day codebase audit" %} is the right companion if you have inherited a project and do not know what is in it.

## FAQ

**Which date should I plan against, 30 March or 31 March?**
30 March. Adobe's deprecation page, updated 15 December 2026, gives 30 March for the SDK, and the 2026.12.0 release notes match it. The 2026.11.0 notes say 31 March. The earlier date costs you nothing.

**Will my production site break on 30 March?**
Adobe's page says existing cloud environments are not affected on that day. The risks are your local builds against the new SDK and then Cloud Manager, which pauses deployments from 27 April and fails them from 15 June.

**Do I have to move to Java 25 now?**
No. Adobe moves all environments in May 2027 regardless. Moving earlier is optional and lets you find problems on your schedule.

**Does a JDK 25 build change my runtime?**
Yes, per Adobe's build environment page: it opts the target environment into the Java 25 runtime, and removing `AEM_JAVA_25_OPT_IN` does not undo it.

**Does the readiness tool upload my pom?**
No. It runs in your browser.

## Closing thought

Nothing in this list is hard. The risk is that the work is invisible until a pipeline pauses a release you cared about. An hour with a dependency tree now is cheap.

Want help with an AEM Cloud Service codebase before the deadlines? [Get in touch](/contact/).

### References

- [Deprecated and removed features and APIs](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/deprecated-removed-features) (Experience League, updated 15 December 2026)
- [Current release notes, 2026.12.0](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) (Experience League)
- [AEM as a Cloud Service 2026.11.0 release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) (Experience League)
- [Build environment](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/using-cloud-manager/create-application-project/build-environment-details) (Experience League)
- [AEM Analyser Maven Plugin](https://github.com/adobe/aemanalyser-maven-plugin) (GitHub)
- [Rapid Development Environments](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/rapid-development-environments) (Experience League)
