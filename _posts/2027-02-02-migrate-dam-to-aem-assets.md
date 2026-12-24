---
layout: post
title: "Migrating to AEM Assets from SharePoint, Bynder, Box or a file share"
seo_title: "Migrate a DAM to AEM Assets: A Practical Playbook"
description: "Plan an AEM Assets migration from a third-party DAM or file share: inventory, metadata, pilot, delta, reconciliation and realistic effort."
ai_summary: "A non-AEM DAM migration requires an inventory of assets, rights and source identifiers; explicit metadata and taxonomy mappings; a tested ingestion route; a repeatable delta and deletion policy; and reconciliation before cutover. Pilot measurements and user-entered work estimates are more reliable than an asset-count-only estimate."
date: 2027-02-02 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-assets
image: /assets/img/og/migrate-dam-to-aem-assets.png
tags: [AEM Assets, DAM, Migration, Metadata, Digital Rights]
---

Moving a DAM is not just copying files. A folder may contain several versions of a campaign image, an expired licence, a spreadsheet mapping filenames to product IDs, and a link used by a hundred pages. A successful upload can preserve none of those relationships.

The [Assets migration lesson]({{ '/learn/assets/migrating-assets-to-cloud-service/' | relative_url }}) covers an AEM-to-AEM path. This playbook focuses on non-AEM sources: SharePoint, Bynder, Box and file shares, where extraction, identifiers and metadata need their own design. The [DAM governance model]({{ '/blog/2027/01/designing-dam-governance-model-aem-assets/' | relative_url }}) covers the operating model the destination needs after cutover.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Inventory before estimating:** count assets, bytes, versions, rights, metadata, references and exceptions—not just folders.
- **Keep a stable source-to-target manifest.** Filenames and paths can change; record identifiers, versions, checksums where feasible and outcomes.
- **Map metadata deliberately.** Decide how controlled values, multi-value fields, rights and missing values become destination data.
- **Pilot the real route with representative files.** Measure extraction, staging, ingestion, processing and validation separately.
- **Plan the delta and deletions before the full load.** Preserve the source until cutover and recovery are agreed.
- **Reconcile and obtain owner sign-off.** A completed import job is not proof of correct rights, metadata or references.

![DAM migration flow from inventory and mapping through pilot, bulk load, delta, reconciliation and cutover, with the source retained for recovery.]({{ '/assets/img/blog/migrate-dam-to-aem-assets/01-migration-flow.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Start with an inventory and a decision owner

For each source, record who owns it, how assets can be exported, API or storage constraints, access restrictions, retained versions and the number and total size of files. Separate files that are approved, archived, duplicated, expired or out of scope. Identify where pages, applications or partners reference existing URLs or IDs.

Do not assume a SharePoint export, a Box export and a Bynder export expose the same metadata or historical versions. Test the actual source's supported export mechanisms and permissions with its administrator; custom connectors and staging storage may be needed. Document any source fields or relationships that cannot be exported.

| Inventory dimension | Question to resolve before the pilot |
|---|---|
| Identity and versions | Which stable ID and version identify the source record? Which versions must be retained? |
| Binary and format | How many assets and bytes, and which large or unusual formats need special handling? |
| Metadata and taxonomy | Which fields, languages and controlled values exist, and who approves transformations? |
| Rights and access | What use, expiry, territory and permission evidence exists outside the file? |
| Dependencies | Which sites, users or external systems consume source URLs and IDs? |
| Change during migration | How will updates, new assets, moves and deletes be captured after the initial snapshot? |

## Build a mapping, not a spreadsheet of guesses

For every field, record source name and type, destination property and type, transformation, allowed values, missing-value behavior and accountable owner. Test single- and multi-value fields, date and timezone interpretation, language variants and any namespace or schema requirements. Decide whether unknown tags are rejected, quarantined or mapped to an agreed fallback; silently dropping them makes reconciliation look better than the data.

Rights deserve a separate decision. A destination metadata field can store a date or territory, but it does not prove a contract permits reuse or recall copies already downloaded. Keep evidence and sign-off with the rights owner. Agree whether assets with unresolved rights are quarantined or excluded from publication.

Maintain a migration manifest with source system and ID, source version, target path and ID, transfer status, metadata status, validation result and timestamps. Add checksums where both sides can produce a comparable checksum of the original binary. Store the manifest securely; it may itself contain sensitive asset identifiers or metadata.

## Choose and test the ingestion route

Separate extraction from ingestion. Depending on the source and entitlements, the route may involve an export into supported cloud storage followed by an AEM Assets bulk import, or a separately engineered ingestion integration. Confirm the supported source types, permissions, import modes and limits for the exact AEM interface and release you use. Do not assume a third-party DAM has a native connector because its files can be exported.

Adobe's [Assets view bulk import documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/assets-view/bulk-import-assets-view) describes supported sources and modes. At the time of writing (December 2026, page updated 9 October 2026), the listed sources are Azure, AWS, Google Cloud, Dropbox and OneDrive. The modes are skip (the default), replace and create version. The page also documents scheduling (one-time, hourly, daily or weekly), an optional metadata CSV placed in the source folder, size and MIME type filters, and an optional "delete source file after import" setting. Those choices have different consequences for delta runs. Test the chosen mode and its metadata behavior on a representative non-production sample; do not enable source deletion as a shortcut to cleanup.

For a separate metadata import, Adobe documents a CSV process for new or existing assets, including a default batch size of 50 and a maximum of 100 for the documented Cloud Service workflow. Confirm the current documentation and version before using these values. The [metadata CSV and file checker]({{ '/tools/assets-metadata-csv-checker/' | relative_url }}) screens common mistakes locally but cannot verify that target assets, schemas or namespaces exist.

## Run a pilot that can expose the expensive problems

Choose a sample with typical and exceptional assets: large files, multiple languages, unusual names, duplicate names in different folders, missing rights, rich metadata and changed or deleted records. Include a small set of URLs or integrations that depend on the source.

Measure each stage separately: extraction, transfer, asset processing, metadata application, validation and human review. Note throttling, retries and the number of exceptions requiring manual decisions. Compare original binaries where feasible, verify target metadata and rights with owners, and test discovery and delivery—not merely the total imported count.

An illustrative estimate: if a pilot finds **120 assets** in a batch and **12 require manual rights review**, that is a 10% observed exception rate for *that sample*. At 5 minutes per review, 12 reviews take one person-hour. Applying that rate to a larger library is only a planning scenario; stratify the sample and remeasure rather than assuming it represents the whole estate.

Estimate engineering and operational work separately: discovery and mapping, extraction and staging, ingestion configuration, exception handling, validation, delta runs, cutover and support. Calendar time also depends on approvals, source access, throughput and whether teams can work in parallel. The [AEM migration estimator]({{ '/tools/aem-migration-estimator/' | relative_url }}) is primarily designed for AEM-to-Cloud projects; its BPA-based output is **not** a calibrated estimate of a third-party DAM migration.

## Design the delta and cutover before loading everything

Define a source snapshot and a repeatable method to find additions, updates, moves and deletions afterward. If the source cannot supply a reliable change feed, plan a supported comparison or a controlled content freeze. Record the cutoff time and how late changes are handled. Test whether a repeat run is safe and how it treats existing binaries and metadata.

Before switching consumers, reconcile counts by status and source, then investigate mismatches at record level. Compare identifiers and versions, binary integrity where possible, mapped metadata, rights, links and access. A deleted source asset is not automatically permission to delete the destination: agree retention and legal-hold rules first.

Keep the source and its access controls in place through an agreed recovery window. Have a written decision on whether rollback means restoring old links, stopping new writes, re-running a delta or another route; avoid promising a reversible cutover without testing it.

## Common mistakes

- **Counting imported files as completion.** Processing, metadata, rights and references need separate checks.
- **Using filenames as identities.** Renames and collisions break a filename-only mapping.
- **Treating a blank CSV cell as a clear operation.** Adobe documents missing metadata values as leaving the property unchanged in its metadata import; verify your version and intended clearing mechanism.
- **Migrating expired content without a rights decision.** A source folder is not evidence that an asset is safe to publish.
- **Running only one full load.** A migration without a delta strategy becomes stale during the migration itself.
- **Using pilot throughput as a guarantee.** Files, processing profiles, external limits and human review vary.

## For AEM teams

The deliverable is a trustworthy library and a repeatable handover: the signed mapping, source-to-target manifest, unresolved exceptions, rights decisions, reconciliation evidence, cutover runbook and owners for ongoing metadata quality. If you are planning a DAM migration, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [Bulk import assets using Assets view](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/assets-view/bulk-import-assets-view) (Adobe Experience League)
- [Import and export asset metadata in bulk](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/admin/metadata-import-export) (Adobe Experience League)
