---
layout: post
title: "Designing a DAM that still works in year three: folders, metadata, rights and the Insights dashboard"
seo_title: "AEM Assets DAM Governance: Metadata, Rights and KPIs"
description: "A practical AEM Assets governance model for folders, metadata, rights, approvals and measurable usage, designed to keep a multi-brand DAM useful after launch."
ai_summary: "A sustainable AEM Assets governance model has named owners for metadata, access, approvals and rights; folders that reflect real access boundaries; a small metadata set with controlled values; and a lifecycle from intake through review, approved use, expiry and archive. AEM can automatically unpublish assets whose configured expiration date has passed, but that does not recall copies already downloaded or delivered by other systems. Group-based permissions, an approval gate and regular cleanup make the policy operational. Assets Insights can show asset usage and delivery signals, while a separate rights register remains the authority for licensing. Measure time to find, metadata completeness, approval delay, expired assets still in use and usage; set targets only after a baseline."
date: 2027-01-15 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-assets
image: /assets/img/og/designing-dam-governance-model-aem-assets.png
tags: [AEM Assets, DAM, Governance, Metadata, Digital Rights, Content Hub]
---

A DAM can launch in good shape and still become hard to trust by year three. The folder tree has multiplied, metadata is half-filled, agencies have more access than they need, and nobody is sure whether the campaign image is still licensed. The usual response is another field, another folder or another policy document. None fixes a system with no clear owners.

The useful question is not "what features should we turn on?" It is "who is accountable for each decision, and what evidence tells us the rules are working?" This is the operating model I would put in place for a multi-brand AEM Assets programme. It complements the [AEM Assets capstone design lesson]({{ '/learn/assets/capstone-design-a-dam/' | relative_url }}), which covers the end-to-end architecture, and the post on [AI metadata in AEM Assets]({{ '/blog/2026/12/ai-metadata-aem-assets-brand-aware-metadata-smart-tags-content-hub/' | relative_url }}), which focuses on what automation may write.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

{% assign dam_migration_post = site.posts | where: 'url', '/blog/2027/02/migrate-dam-to-aem-assets/' | first %}
{% if dam_migration_post %}For moving a third-party library into this operating model, see the [DAM migration playbook]({{ dam_migration_post.url | relative_url }}).{% endif %}

## TL;DR

- **Name owners before you add fields.** Each metadata group, vocabulary, access boundary and approval gate needs one accountable owner.
- **Use folders for access and work boundaries.** Use metadata to describe region, campaign, product and rights; avoid encoding every combination in the path.
- **Make rights actionable.** Record the source, permitted use, territory and expiry, then give one team responsibility for review and renewal.
- **Treat approval as a process, not a status label.** Define who can move an asset into an approved or published state and what evidence they check.
- **Use group-based access.** Grant access by team and role, with folder boundaries for agencies; avoid personal exceptions as the default.
- **Use Insights for usage signals, not licence decisions.** A usage dashboard can show what is being used; it cannot tell you whether the contract still permits it.
- **Measure a baseline, then set targets.** Time to find, required-field completeness, review delay and expired-use incidents are better signals than the raw asset count.

## A governance model is an operating system

Governance is the small set of decisions that lets people find and reuse the right asset without exposing the wrong one. It joins four things that are often designed separately:

1. **People:** who owns the rules, maintains the metadata and makes the approval decision.
2. **Information:** what an asset means, where it may be used and when that permission ends.
3. **Controls:** which groups can see, edit, approve, publish or share it.
4. **Evidence:** how you know that the rules are being followed and the library is useful.

The diagram shows the lifecycle I use as a starting point. The exact workflow and metadata fields are organisation-specific; the diagram is a governance design, not a claim that AEM ships these states as one fixed workflow.

![A DAM governance lifecycle from intake and metadata capture through review, approved delivery, expiry and archive, with owners, group access and measurement applying across every stage]({{ '/assets/img/blog/aem-dam-governance-model/01-governance-lifecycle.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

The Adobe [metadata best practices guide](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/best-practices/metadata-best-practices) makes the same important distinction: plan the content journey, decide who owns each property and vocabulary, define quality rules, and plan permissions and reviews. A schema is useful only when somebody keeps those decisions current.

## Start with decision rights

Write a one-page responsibility map before configuring the DAM. A practical starting point:

| Decision | Accountable owner | Day-to-day operator | Evidence |
|---|---|---|---|
| Metadata model and controlled values | DAM product owner | Metadata steward | Approved schema and change log |
| Brand accuracy and release approval | Brand owner | Brand reviewer | Approval record and sample review |
| Rights and permitted use | Legal or rights owner | Rights coordinator | Source licence, territory and expiry |
| Folder access and agency membership | DAM product owner | AEM administrator | Group-to-folder access review |
| Delivery and asset reuse | Channel owner | Site or campaign team | Usage and delivery reports |
| Retention and cleanup | Records or DAM owner | Asset operations | Review queue and removal log |

One person can hold more than one role in a small team. The important part is that the owner is named, the decision is clear, and there is a backup for holidays or staff turnover. Avoid making the AEM administrator the default owner of commercial rights or brand meaning: they can configure the control, but they cannot invent the policy.

Record how exceptions work too. Who can request a new metadata value? Who approves temporary agency access? What happens when a campaign owner leaves? A short, visible process for these cases is more useful than a long policy that nobody can find.

## Let folders express access boundaries

Folders are excellent for separating work that must not be visible to the same people. They are a poor substitute for a taxonomy. If every combination of brand, region, campaign, channel and asset type becomes another folder level, authors must guess where a file belongs and the path becomes an unreliable source of truth.

For a fictional multi-brand organisation, a first pass might look like this:

```text
/content/dam/acme/
  brands/
    brand-a/
      work-in-progress/
      approved/
    brand-b/
      work-in-progress/
      approved/
  shared/
    corporate/
    templates/
```

This is an example, not a universal AEM structure. Use separate branches where access or workflow genuinely differs: agency work-in-progress should not be mixed with approved masters, and one brand should not accidentally inherit another brand's permissions. Store region, product, campaign, language and asset type as governed metadata when users need to filter across those dimensions.

Before creating a folder, ask:

- Does a different group need different access?
- Is there a distinct workflow, retention rule or system owner?
- Would a metadata filter solve the discovery need without another access boundary?

Adobe's [permissions guidance](https://experienceleague.adobe.com/en/docs/experience-manager-learn/assets/governance/permissions-management) recommends managing access through groups rather than granting permissions user by user, with individual folder ownership as a specific exception. Apply the same discipline to agencies: create separate groups for each partner, restrict them to their assigned work areas, and remove membership when the engagement ends.

## Keep the metadata model small and owned

The metadata model should answer the questions users actually ask and the controls the business must enforce. Start with a manageable set of fields; add one only when there is a user, an owner and a clear use for its value.

| Field group | Example values | Owner | When it must be present |
|---|---|---|---|
| Identity | Title, description, asset type, source ID | DAM steward | At intake |
| Classification | Brand, region, product, language, campaign | Brand or taxonomy owner | Before approval |
| Rights | Rights holder, permitted channels, territory, licence end date, restrictions | Legal or rights owner | Before external use |
| Lifecycle | Review status, approver, approval date, review-by date | Brand owner | Before release |
| Technical | Format, dimensions, duration, checksum | Platform or ingestion process | Captured automatically where possible |

These are example fields, not a fixed AEM schema. Adobe's [metadata best practices](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/best-practices/metadata-best-practices) recommend controlled vocabularies, required fields that support discovery, and capturing metadata at ingestion. The guide also warns that reprocessing can overwrite curated values when profiles or embedded XMP update the same properties. Keep human-owned fields separate from values that automation may rewrite, and review the impact before bulk reprocessing.

For each field, document:

- the business definition (what does "global" mean?);
- the allowed values and who can change them;
- whether the field is required at intake, review or release;
- whether it comes from a system of record, a person or an automated process;
- who resolves missing or conflicting values.

Make required fields stage-aware. Requiring a final usage-rights decision from an agency at upload creates bad data; requiring it before an asset is approved for external use is a meaningful gate. The [bulk metadata CSV checker]({{ '/tools/assets-metadata-csv-checker/' | relative_url }}) can catch structural import problems, but it cannot decide whether a value is correct or whether a licence permits a specific use.

## Make rights and expiry operational

For licensed or restricted assets, record the evidence and the rule together: who granted the right, what use is allowed, which markets or channels are covered, and the date that triggers a review or expiry. Do not rely on a filename, an email thread or a note in a project-management tool as the only record.

In AEM Assets, the documented expiration field uses `prism:expirationDate`; Adobe says expired published assets are automatically unpublished. That is a useful safeguard, but it is not the whole rights process. A person still has to enter a correct date, respond to a renewal, check references and coordinate with systems that received a copy. Unpublishing an AEM asset cannot recall a file already downloaded or remove a separately uploaded copy from another platform.

For every expiring asset, define:

1. who receives the review task and how early they receive it;
2. who can renew the licence or approve a replacement;
3. what happens if nobody responds by the expiry date;
4. how teams find assets that are already used in campaigns or pages;
5. how you record the final renewal, replacement or retirement decision.

Do not treat "approved" as permanent. Approval should say what was approved, by whom, for which channels or territory, and whether it has a review date. The exact status names and workflow are yours to design; ensure that a label alone cannot bypass the actual access and publishing controls.

One emerging option is Adobe's AI-powered DRM service, which extracts usage rights from licence documents into metadata, with confidence scores to support human review. At the time of writing (December 2026), Adobe's 2026.12.0 release notes list it as Limited Availability for selected customers in North America, with general availability planned for January 2027. The 2026.11.0 notes called it Generally Available, so check its status with Adobe before you plan around it. Whatever its status, keep a person responsible for approving every extracted rights value. The service can propose rights metadata; it should not own it.

See Adobe's [digital rights management documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/drm) for the product behavior, then have Legal define the policy. Product behavior is not a substitute for interpreting a contract.

## Use Insights to answer operational questions

The Assets Insights experience can surface usage signals such as an asset's usage score, impressions and clicks. Adobe's [AEM Assets Insights documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/assets-insights) describes those signals, while the newer [Insights dashboard guide](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/assets-view/aem-assets-activation-report) covers asset profiles, search behavior, downloads, link sharing and delivery metrics. Availability and the data shown depend on the configured product capabilities and integrations.

Use those reports to ask better questions:

- Which assets are actually reused, and which are never selected?
- Do teams search for terms that the metadata model does not capture?
- Which asset types or delivery paths generate the most failures?
- Are users downloading locally because the approved delivery route is hard to use?

Do **not** infer rights from popularity. High impressions do not mean a licence is valid, and a low-usage asset is not automatically safe to delete. Insights is an input to a review, not the authority for rights, retention or business value.

Choose a compact scorecard, with an owner and a review frequency for each measure:

| Measure | How to calculate it | Starting target |
|---|---|---|
| Time to find | Median time for a set of users to locate a known approved asset | Baseline first; then reduce it |
| Required metadata completeness | Assets with all stage-required fields / assets sampled | Agree a threshold by asset type |
| Approval delay | Median time from review request to decision | Set by campaign cadence |
| Rights exposure | Expired or unverified assets still in active use | Zero unresolved high-risk cases |
| Duplicate rate | Duplicate candidates confirmed / assets sampled | Reduce after cleanup |
| Usage coverage | Assets with observable usage data / assets in the selected scope | Track coverage separately from usage |

The targets above are operating choices, not Adobe benchmarks. Establish a baseline with a representative sample, including assets from different brands, regions and formats. If only a subset of delivery channels reports usage, call that out rather than presenting it as total DAM usage.

## A 90-day rollout that avoids a giant cleanup

**Days 1–30: decide and baseline.** Name the owners, agree the folder boundaries, document the first version of the metadata dictionary and measure current search time, missing rights values and duplicate candidates. Choose a single brand or asset type for the pilot.

**Days 31–60: configure and rehearse.** Apply the schema and group permissions to a controlled pilot area. Test intake, approval, external access, expiry and search with real users. Include a negative test: an agency account should not be able to browse another agency's work or an unapproved master. Record issues and adjust the rules before expansion.

**Days 61–90: scale and operate.** Roll out by folder or brand, train the people who own metadata and approvals, and start a monthly exception review. The DAM owner reviews the scorecard; Legal reviews rights exceptions; platform operations reviews access changes and publishing behavior. Keep the cleanup queue small and recurring rather than scheduling an annual purge.

These are suggested phases, not guaranteed durations. Scale the timeline to the asset volume, the number of systems and how much review capacity the business can provide.

## Mistakes that make the model decay

- **Making every field mandatory at upload.** Authors fill in placeholders to get past the form. Require the field when the decision actually needs it.
- **Treating a folder name as rights evidence.** A `/licensed/` path cannot say which territory, channel or end date the contract allows.
- **Giving agencies broad read access "for convenience."** Give each partner the smallest work area and role that lets them deliver.
- **Letting an AI field replace a governed field.** Automated descriptions can assist discovery; they should not silently become the authority for usage rights or approval.
- **Assuming the dashboard is the policy.** Analytics show activity; owners decide retention, renewal and permission.
- **Cleaning up by deletion alone.** Find references and owners first, then archive or remove with an auditable decision.
- **Writing a policy with no review date.** Assign an owner to every vocabulary, permission model and rights workflow, and revisit them as the business changes.

## For AEM teams

Begin with the access map and the rights lifecycle, not a redesigned folder tree. Write down who owns each decision, keep the metadata dictionary short enough to maintain, pilot it with real authors and agencies, and use Insights as evidence about use. Then automate the parts with a reliable source of truth.

If you are designing a new AEM Assets programme, use the [DAM capstone]({{ '/learn/assets/capstone-design-a-dam/' | relative_url }}) to work through structure and migration trade-offs, and the [AI metadata article]({{ '/blog/2026/12/ai-metadata-aem-assets-brand-aware-metadata-smart-tags-content-hub/' | relative_url }}) for controls around generated values. The [metadata governance project]({{ '/learn/assets/project-governance-model/' | relative_url }}) is a practical exercise for writing down roles, permissions, approvals and expiry rules.

{% assign governed_delivery_post = site.posts | where: 'url', '/blog/2027/03/governed-dynamic-media-openapi-delivery/' | first %}
{% if governed_delivery_post %}For access and cache boundaries, see [governed Dynamic Media delivery]({{ governed_delivery_post.url | relative_url }}).{% endif %}

## Closing thought

A useful DAM is not the one with the most fields or the most folders. It is the one where a person can find the right asset, understand whether it is safe to use, and see who owns the next decision. Make those responsibilities visible, measure the exceptions, and the system has a chance of remaining trustworthy after launch.

### References

- [Metadata best practices: Plan, build, and govern](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/best-practices/metadata-best-practices) (Adobe Experience League)
- [Assets Insights](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/assets-insights) (Adobe Experience League)
- [Insights dashboard in AEM Assets](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/assets-view/aem-assets-activation-report) (Adobe Experience League)
- [Digital rights management in Assets](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/drm) (Adobe Experience League)
- [Permissions Management](https://experienceleague.adobe.com/en/docs/experience-manager-learn/assets/governance/permissions-management) (Adobe Experience League)
- [Import and export asset metadata in bulk](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/admin/metadata-import-export) (Adobe Experience League)
