---
layout: post
title: "Packages, filters and repoinit on AEM as a Cloud Service"
seo_title: "AEM Cloud Service: filter.xml and Repoinit"
description: "Avoid AEM Cloud Service deployment surprises by separating package ownership, reviewing filter modes and defining service users with repoinit."
ai_summary: "AEM as a Cloud Service separates immutable application paths from mutable repository content. A safe package design declares narrow filter roots and intentional import modes, keeps the container focused on embedded artifacts, and uses repoinit for application-owned baseline structures and service users. Validate package contents, effective permissions and repeat deployments in a non-production environment."
date: 2027-02-09 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-filter-xml-repoinit-cloud-service.png
tags: [AEM as a Cloud Service, FileVault, Repoinit, Content Packages, Service Users]
---

An AEM deployment can fail because a package contains the wrong kind of content. More subtly, it can succeed while replacing mutable content that authors expected to keep. Both problems start with the same question: who owns each repository path, and what is a deployment allowed to change there?

The [project structure lesson]({{ '/learn/aem/project-structure/' | relative_url }}) introduces the modules. This article focuses on the decisions behind package boundaries, FileVault filters and repoinit.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Separate application code from mutable content.** Cloud Service treats `/apps` and `/libs` as immutable at runtime; `/content` and `/conf` are mutable.
- **A filter root declares scope, not intent.** Review the actual package contents, import mode and existing repository state.
- **`replace` is the default.** Choose merge or update behavior deliberately, and test with content already present.
- **Use repoinit for application-owned baseline structures, service users and ACLs**, not as a substitute for governance of author content.
- **Test a second deployment and user permissions**, not just a successful first install into an empty environment.

![A container package embeds application, configuration and content packages; repoinit creates baseline structures and principals while authored content remains mutable.]({{ '/assets/img/blog/aem-filter-xml-repoinit-cloud-service/01-package-boundaries.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Understand the boundaries

Adobe's [project structure guidance](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/aem-project-content-package-structure) describes `/apps` and `/libs` as immutable after startup. Other areas, including `/content`, `/conf` and `/oak:index`, are mutable at runtime. Index definitions are an important packaging exception: Adobe describes deploying them with code even though `/oak:index` is mutable.

| Responsibility | Typical location | Review question |
|---|---|---|
| Application components and client libraries | Application package under `/apps` | Is this code deployed through the build rather than edited at runtime? |
| OSGi configuration and repoinit | Configuration package and appropriate run mode | Are secrets externalized and service mappings correct? |
| Required mutable content and configuration | Content package, for example `/content` or `/conf` | Can a deployment overwrite author-managed changes? |
| Embedded deployment artifacts | Container package | Does the container only embed supported artifacts rather than contain ordinary code or content? |
| Index definitions | `/oak:index`, packaged as Adobe specifies | Is the definition compatible with the target Cloud Service release and workload? |

This is a conceptual map; inspect the project's actual package type, embed configuration and generated artifacts. An `all` package is a container for deployable subpackages and bundles, not a reason to mix their repository contents.

## A filter root is a boundary with consequences

A FileVault `filter.xml` describes the workspace paths covered by a package. A root such as `/content/example` can cover a large existing tree; include and exclude patterns narrow what applies, and ordering matters. Read the [FileVault workspace filter reference](https://jackrabbit.apache.org/filevault/filter.html) alongside the package contents.

| Mode | General behavior | Question before deployment |
|---|---|---|
| `replace` | Replaces covered existing content with imported content and can remove covered content absent from the package | Could this remove or overwrite author-managed content? |
| `merge_properties` | Adds new content without changing existing content | Are existing values intentionally left unchanged? |
| `update_properties` | Adds and updates content without deleting existing content | Which existing values may be updated by the package? |
| `merge`, `update` | Older modes, superseded by the two modes above because FileVault says their handling is inconsistent and has many edge cases (the import mode page does not mark them deprecated) | Does the project's FileVault version and migration plan support a safer alternative? |

These are summaries, not substitutes for the [FileVault import mode reference](https://jackrabbit.apache.org/filevault/importmode.html): node types, protected properties and authorizables have edge cases. Verify the FileVault version used by the build and actual package installation behavior. A broad root with `merge_properties` may avoid one deletion scenario, but it does not automatically make the ownership model correct.

As an illustrative test, create three pages under a sample root: one supplied by the package, one modified by an author and one created only by an author. Install the package, modify the latter two in a non-production environment, and install it again. Record exactly what survives for the chosen mode and filter patterns. Never perform a destructive package experiment against production.

Use the [filter.xml validator]({{ '/tools/content-package-filter-validator/' | relative_url }}) to flag roots, modes and possible overlaps between two pasted filters. It cannot inspect package contents, evaluate Java regex semantics or predict installation order.

## Repoinit defines application prerequisites

Repoinit lets an application define baseline structures, users, service users, groups and ACLs through configuration. Adobe recommends it for mutable content that is logically part of the application. This is useful for a service that needs a narrowly scoped identity and repository permissions without relying on a manual setup step.

A minimal example is an OSGi factory configuration in your configuration package, for example `org.apache.sling.jcr.repoinit.RepositoryInitializer~acme-feed.cfg.json`. The factory PID is `org.apache.sling.jcr.repoinit.RepositoryInitializer` and the `scripts` property holds one repoinit statement per array entry (syntax from the Apache Sling repository initialisation documentation):

```json
{
  "scripts": [
    "create service user acme-feed-reader",
    "set ACL for acme-feed-reader",
    "  allow jcr:read on /content/acme",
    "end"
  ]
}
```

The service user still needs a separate service-user mapping for your bundle and subservice, and the path should be as narrow as the operation allows.

The design is still the team's responsibility:

1. Define the operation and the narrowest repository paths and privileges it needs.
2. Create the supported service user and an appropriate service-user mapping for the bundle and subservice.
3. Configure the ACL for the intended principal; check whether existing scripts grant broader access elsewhere.
4. Deploy to a non-production environment and obtain a service resolver using the mapping.
5. Test both the intended operation and a denied operation outside its scope; repeat the deployment to check the script's behavior.

The [repoinit and service-user builder]({{ '/tools/repoinit-builder/' | relative_url }}) can generate a starting configuration and review common script risks. It cannot see effective permissions, other ACLs or the actual bundle name. Follow Adobe's [service user guidance](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/developing/advanced/service-users) and review generated scripts before committing them.

## A deployment review checklist

- Identify each package's type, filter roots, included content and owner.
- Verify that `/apps` code, mutable content, configuration and index definitions follow the target Cloud Service packaging rules.
- Inspect broad roots, default `replace` behavior, overlaps and include/exclude ordering.
- Confirm service users, mapping names, run modes and least-privilege ACLs.
- Run project build and FileVault validation; inspect the actual produced packages.
- Test install and repeat deployment with representative existing content and permissions.
- Record recovery steps and obtain content-owner sign-off before promoting.

The [five-day AEM code review checklist]({{ '/blog/2027/01/auditing-an-inherited-aem-codebase-in-five-days/' | relative_url }}) shows how this fits into an inherited-estate assessment.

## Common mistakes

- **Assuming a successful deployment proves content survived.** Check the target state before and after a repeat install.
- **Treating a filter as a full contents manifest.** Inspect the built package as well.
- **Using a service user with broad permissions because the integration failed.** Diagnose the missing operation and grant only what is needed.
- **Assuming repoinit sees every ACL.** Effective access can depend on other groups, scripts and repository policies.
- **Ignoring index packaging exceptions.** Runtime mutability and recommended deployment packaging are different questions.

Package ownership is a contract between developers, authors and operations. Make the contract explicit, test it on a populated environment, and keep it with the release. For help reviewing an AEM Cloud Service deployment, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [AEM Project Structure](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/aem-project-content-package-structure) (Adobe Experience League)
- [Workspace Filter](https://jackrabbit.apache.org/filevault/filter.html) (Apache Jackrabbit FileVault)
- [Import Mode](https://jackrabbit.apache.org/filevault/importmode.html) (Apache Jackrabbit FileVault)
- [Service users in AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/developing/advanced/service-users) (Adobe Experience League)
