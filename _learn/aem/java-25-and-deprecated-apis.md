---
last_modified_at: 2026-12-26
title: "Preparing code for Java 25 and the deprecated API removal"
seo_title: "Java 25 and Deprecated APIs in AEM: Prepare Your Code"
description: "Find deprecated Java APIs in an AEM project, pin the right Java version in Cloud Manager and plan for the 2027 Java 25 runtime move, with a hands-on check."
track: aem
level: 5
order: 31
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can find deprecated Java packages in an AEM Maven project, set the Java version Cloud Manager builds with, and explain the 2027 dates and why they differ between Adobe's pages."
prereq: "Lesson 29 (Cloud Manager pipelines) and lesson 30 (environments). You should be able to run a Maven build and read a pom.xml."
terms:
  - { t: "Deprecated API", d: "A Java package or class that Adobe has announced it will remove. It still works for now, but pipelines warn, pause and then fail." }
  - { t: "Transitive dependency", d: "A library you did not add yourself, pulled in because another library needs it. Guava often arrives this way." }
  - { t: "java-version file", d: "The file .cloudmanager/java-version. It holds the major version of the JDK that runs your Maven build in Cloud Manager." }
  - { t: "Runtime opt-in", d: "Moving an environment to the Java 25 runtime early, with the variable AEM_JAVA_25_OPT_IN or by building with JDK 25." }
  - { t: "Compiler release", d: "The Maven setting maven.compiler.release. It fixes the Java language level and API level your code is compiled against." }
mistake: "Fixing only the imports you wrote. The deprecated packages often arrive through a dependency, and the Java version file is a separate setting from the compiler target, so a green local build proves less than people think."
try_it:
  - "Open your project's .cloudmanager/java-version file. Write down the value, or note that the file is missing."
  - "Run `mvn dependency:tree > tree.txt` in the project root and open the file."
  - "Search tree.txt and your source for `com.google.common`, `org.apache.tika`, `org.apache.commons.fileupload` and `com.day.cq.xss`."
  - "Paste the tree into the Java 25 readiness tool linked below and compare its findings with your search."
  - "Find maven.compiler.release in your parent pom. Decide whether it should stay at 21 or move to 25, and write the reason in one sentence."
  - "Open Adobe's 'Deprecated and Removed Features and APIs' page and check that the dates in this lesson still match."
quiz:
  - q: "Which statement about the .cloudmanager/java-version file is correct?"
    options:
      - "It sets the Java language level your code is compiled to"
      - "It lists the Java packages you want Adobe to keep available"
      - "It sets the JDK that runs your Maven build, and building with 25 also opts the environment into the Java 25 runtime"
      - "It is optional and has no effect on the runtime"
    answer: 2
    why: "The file picks the JDK that runs Maven. It does not set the compiler target. Adobe's build environment page says a JDK 25 build also opts the target environment into the Java 25 runtime."
  - q: "Adobe's pages disagree by one day on when the second set of nine packages is removed. What is a sensible way to plan?"
    options:
      - "Plan against the earlier date, 30 March 2027, and re-check Adobe's page before release"
      - "Ignore both and wait for Cloud Manager to fail"
      - "Use the later date, because release notes always win"
      - "Assume the dates only apply to production"
    answer: 0
    why: "The release notes say 31 March and the deprecation page, updated 15 December 2026, says 30 March for the SDK. Planning for the earlier date costs nothing. Cloud Manager only pauses deployments from 27 April and fails them from 15 June."
  - q: "Your code has no import of com.google.common, but the pipeline still flags Guava. What is the most likely cause?"
    options:
      - "Cloud Manager scans comments"
      - "A bug in the SonarQube scan"
      - "Maven caches old builds"
      - "A library you depend on uses Guava, so it arrives as a transitive dependency"
    answer: 3
    why: "Deprecated packages often come in through another library. mvn dependency:tree shows which dependency pulls them in, so you can replace it or exclude it."
  - q: "What does setting maven.compiler.release to 21 on a JDK 25 build do?"
    options:
      - "It stops the environment from ever using the Java 25 runtime"
      - "It compiles against the Java 21 language and API level, and does not block the Java 25 runtime opt-in"
      - "It makes Cloud Manager ignore the java-version file"
      - "It is invalid and fails the build"
    answer: 1
    why: "Adobe's build environment page says a lower compiler target does not block the Java 25 runtime opt-in. The release value and the JDK are separate settings."
go_deeper:
  - { title: "AEM Java 25 and deprecated API readiness checker", url: "/tools/aem-java25-readiness/", why: "a browser tool for the hands-on steps above" }
  - { title: "Previous lesson: Environments and the deployment flow", url: "/learn/aem/environments-and-deployment-flow/" }
---
## The problem: two clocks are running

Two changes land on AEM as a Cloud Service in 2027, and they are easy to mix up.

1. **The Java runtime moves from 21 to 25.** Adobe says the SDK has supported Java 25 since 29 October 2026, lower environments move from January to April 2027, and all environments, including staging and production, move in May 2027.
2. **A second set of Java packages is removed.** Nine packages that Adobe deprecated are due to leave the SDK in March 2027.

Think of two bus routes that share a stop. You can miss either one, and a missed connection is painful.

## What is being removed

At the time of writing (December 2026), Adobe's deprecation page lists nine packages for removal: `org.bson`, `com.github.jknack.handlebars`, `org.apache.jackrabbit.webdav.client.methods`, `com.day.cq.xss`, `com.day.cq.wcm.commons.utils`, `org.apache.tika`, `org.apache.commons.fileupload`, `opennlp.tools` and `com.day.cq.commons.predicate`. A separate, earlier set, including Guava (`com.google.common`) and log4j, has failed the Code Quality step since 14 April 2026.

The dates differ between sources:

| Source | What it says |
|---|---|
| 2026.11.0 release notes | Removal on 31 March 2027 |
| Deprecation page, updated 15 December 2026 | SDK removal 30 March 2027. Cloud Manager pauses deployments that reference the packages from 27 April and fails them from 15 June. Removal from new AEM releases 18 October 2027 |

Plan against the earlier date. Dates like these have moved before, so re-check Adobe's page when you read this.

## Find the usage, including the hidden kind

Search your own source first. Then look at what your dependencies bring with them. Run `mvn dependency:tree` and look for the libraries behind the nine packages. A Guava or Tika jar that you never declared is a transitive dependency. Fix it by replacing the library that needs it, excluding it, or embedding the library you actually need in your own bundle.

The Build Analyzer plugin (`aemanalyser-maven-plugin`) runs locally the kind of checks Cloud Manager runs on your packages. It is useful for bundle import and export problems. Adobe's pages I read do not say it lists the deprecated packages, so do not use it as your only check.

## Pin the Java version on purpose

Cloud Manager's default JDK is 8. For an AEM Cloud Service project, add `.cloudmanager/java-version` with only the major version: 25, 21, 17 or 11. Adobe recommends 25. Anything else is ignored.

Keep three settings apart in your head:

- the **JDK that runs Maven** (the java-version file);
- the **compiler target** (`maven.compiler.release`);
- the **runtime** the environment uses (21 now, 25 in 2027).

A JDK 25 build opts the environment into the Java 25 runtime, and deleting `AEM_JAVA_25_OPT_IN` does not undo that. If you move to 25, first check that ASM, Groovy, SPI Fly and JaCoCo meet the versions on Adobe's build environment page.

<details markdown="1">
<summary>Predict first, then reveal: you set the java-version file to 25 on a Friday. What changed for the dev environment?</summary>

The build now runs on JDK 25, and the dev environment is opted into the Java 25 runtime, whatever your compiler release says. That is a runtime change, so test it. It is not just a build tweak.

</details>

## Plan the order

1. Scan with the readiness tool and fix the nine packages first, because their dates come first.
2. Pin `.cloudmanager/java-version` and test on a dev environment.
3. Move the compiler release only when you want Java 25 features.
4. Re-check Adobe's dates every month until May 2027.

## Related

The post {% include post-link.html url="/blog/2027/01/aem-2027-code-deadlines-java-25-deprecated-api-removal/" text="The 2027 AEMaaCS code deadlines" date="22 January 2027" %} has the full date table, Build Analyzer notes and RDE limits.
