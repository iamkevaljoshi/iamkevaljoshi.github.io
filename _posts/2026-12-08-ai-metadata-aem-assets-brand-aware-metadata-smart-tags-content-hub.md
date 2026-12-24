---
layout: post
title: "AI metadata in AEM Assets in 2026: Brand-Aware Metadata, Smart Tags and Content Hub AI Search, and what to govern"
seo_title: "AI Metadata in AEM Assets: Brand-Aware Metadata and Smart Tags"
description: "How AI metadata works in AEM Assets in late 2026: Smart Tags, Brand-Aware Metadata and Content Hub AI Search, their documented limits, and the governance to set up first."
ai_summary: "AEM Assets now has three AI layers that do different jobs, plus a fourth, lighter one, AI-generated metadata. Smart Tags are provisioned by default and add generic keywords with confidence scores for images, video and text assets. Brand-Aware Metadata (BAM), generally available since release 2026.11.0 (19 November 2026), fills your own metadata properties from prompts, referenced properties and controlled vocabulary, applied through processing profiles. AI-generated metadata adds a title, description and keywords on upload, and Content Hub AI Search adds a vector-based semantic search to the keyword search (limited availability in 2026.9, generally available in 2026.10). Adobe documents the limits: BAM evaluates images only, overwrites existing values in its target properties, uses a general-purpose model, does not apply governance Brand Guidelines automatically, and consumes credits per generation. Reprocessing an asset re-runs these steps, so moderated Smart Tags are lost and BAM values are overwritten. The practical approach is to design the metadata model and tag hierarchy first, write one prompt per property, validate on a sample of about 20 assets, review low-confidence results, get sign-off, then scale."
date: 2026-12-08 10:00:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: aem-assets
image: /assets/img/og/ai-metadata-aem-assets-brand-aware-metadata-smart-tags-content-hub.png
tags: [AEM Assets, AI, Metadata, Brand-Aware Metadata, Smart Tags, Content Hub, Governance]
---

Every DAM programme I review has the same metadata problem. The library has hundreds of thousands of assets, a metadata schema with forty fields, and a librarian team that has time to fill in four of them. The business case for AI metadata writes itself.

What does not write itself is the operating model. AEM Assets now has three main AI features that touch metadata, they run at different points, they overwrite different things, and one careless "reprocess folder" click can reset weeks of human curation. In 2026 the technology is the easy part. The difficult part is deciding what the machine may write, what a person must check, and how you prove the result is good enough.

This post maps the three layers (and a fourth, smaller one), sets out the limits Adobe documents, explains how they interact, and gives you a rollout plan with a quality gate. For the mechanics of enabling each feature, the [smart tags and AI enrichment lesson]({{ '/learn/assets/smart-tags-and-ai-enrichment/' | relative_url }}) is the how-to; this is the decision and governance view. The broader product map is in [AI in AEM in 2026: what's real, what's useful and what to wait for]({{ '/blog/2026/11/ai-in-aem-what-is-real-what-is-useful/' | relative_url }}), and I do not repeat it here.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **There are three main AI layers, with three different jobs, and a fourth small one.** Smart Tags describe what is visible. Brand-Aware Metadata (BAM) fills *your* fields from prompts and context. AI Search in Content Hub retrieves assets by meaning. AI-generated metadata (title, description, keywords) feeds that search.
- **BAM has been generally available since release 2026.11.0 (19 November 2026).** It was a beta in the 2026.9.0 and 2026.10.0 notes. The current notes (2026.12.0) no longer list it, so cite the 2026.11.0 notes. Your environment still needs it enabled.
- **Know the documented limits.** BAM evaluates images only, **overwrites** existing values in its target properties, uses a general-purpose model, does not apply governance Brand Guidelines automatically and consumes credits for each generation.
- **Reprocessing is not harmless.** It re-runs processing. Moderated Smart Tags are not retained, and BAM values are overwritten.
- **Design the metadata model first.** Controlled vocabularies, scoped tag hierarchies and a schema in the Admin view are inputs to BAM, not things it fixes.
- **Validate before you scale.** Start with about 20 assets, review the low-confidence results in the quality report, get organisational sign-off, then reprocess the rest.
- **Match the tool to the field.** Use rules for deterministic values, Smart Tags for generic discovery, BAM for brand and context fields, and people for anything with legal or reputational weight.

## The three layers, side by side

| | **Smart Tags** | **Brand-Aware Metadata (BAM)** | **Content Hub AI Search** |
|---|---|---|---|
| **Job** | Generic keywords that describe the asset | Values for your own metadata properties | Find assets by meaning and intent |
| **Reads** | The asset content (images, text, video) | The image, file name and path, brand prompt, referenced properties | Metadata text, turned into embeddings |
| **Writes** | Smart Tags with confidence scores | Properties you choose: alt text, product attributes, classification, region, language | Nothing; it changes retrieval |
| **Enabled how** | Provisioned automatically on Cloud Service | Enabled for your environment, then configured with prompts and processing profiles | Choose AI Search or Keyword on the Search tab of the Content Hub configurations, then save |
| **Existing assets** | Not tagged until reprocessed | Applied by reprocessing a folder | Applies to search, no reprocessing of binaries needed |
| **Main risk** | Generic or off-brand tags | Wrong values written over good ones | Weak metadata gives weak semantic results |

![The AI metadata pipeline in AEM Assets from upload through processing, Smart Tags, Brand-Aware Metadata, a quality gate and search, with a loop showing that reprocessing re-runs the middle steps]({{ '/assets/img/blog/ai-metadata-aem-assets-brand-aware-metadata-smart-tags-content-hub/01-ai-metadata-pipeline.svg' | relative_url }}){: width="1200" height="480" loading="lazy" decoding="async"}

## Smart Tags: generic, automatic and easy to forget

Smart Tags are provisioned automatically for AEM as a Cloud Service, so there is nothing to install. Adobe AI analyses images, text-based assets and video, and writes keywords to the asset, shown on the Basic tab of the properties page. They appear in descending order of **confidence score**, and search results are ranked using it. Manual tags get a confidence of 100%, so an asset with a matching human tag outranks one with only a matching Smart Tag.

What the documentation says that matters for operations:

- **Existing assets are not tagged retroactively.** Smart tagging runs during asset processing, so older assets carry no Smart Tags until an administrator reprocesses them.
- **Moderation does not survive reprocessing.** You can remove an inaccurate tag or promote a tag for an asset, but Adobe states that moderated tags are not retained when the asset is reprocessed. The original set comes back.
- **Supported formats are specific.** Images are identified by MIME type, text assets by file format, and video by container and codec. A format outside the list is not tagged.
- **Adobe asks you to review them.** The documentation says to check that generated tags conform to your brand and its values.

Smart Tags are good at *generic* discovery: "mountain", "person", "coffee". They are not good at *your* vocabulary, which is why BAM exists.

## AI-generated metadata: the fourth layer

There is a smaller feature that is easy to miss. AI-generated metadata creates a title, a description and keywords for an uploaded asset. After processing, you find them on the **AI-Generated** tab of the asset properties, where you can add your own keywords. Adobe's page (updated 9 October 2026) describes it as an enhancement of Smart Tags, and administrators can switch it off for an environment or a folder.

It matters for search. Adobe's search documentation (updated 4 November 2026) says the AI-generated values, stored as `autogen:title`, `autogen:description` and `autogen:subject`, are used first, then the human-curated `dc:title`, `dc:description` and `dc:subject`, with the file name and Smart Tags as a fallback. So the machine-written text can shape what AI Search finds, before your librarians' fields are read.

How it differs from BAM: it writes generic descriptive text into its own properties, with no prompts, brand context or controlled vocabulary. BAM writes your fields. If you use both, decide which one owns each searchable field.

## Brand-Aware Metadata: your fields, written by a model

BAM is the feature that changes the metadata operating model. It generates values for properties **you** define, such as alt text, product attributes, asset classification, region and language, whenever an asset is uploaded or reprocessed, and applies them through processing profiles.

### How it is configured

BAM uses layered prompting:

- A **brand prompt** gives reusable brand and campaign context: who you are, tone, naming conventions, content rules. It can be scoped to processing profiles, so a folder's profile carries its own campaign context.
- A **property prompt** instructs the model for one metadata property. Adobe's guidance is one prompt per property, organised around the property, not around individual values.
- **Referenced properties** feed existing metadata or the file path into the prompt as supporting context. BAM runs after other metadata extraction, so values from upstream systems or embedded XMP are available.
- **Controlled vocabulary** restricts output to approved values, with a definition for each value explaining when to choose it. It supports single or multiple values and tag fields.
- **Prompt Playground and Prompt Enhancer** preview generated values on sample assets without writing metadata, and suggest improvements.

The metadata schema must be one defined in the **Admin view**. Schemas created in the Assets view do not appear in the prompt editor's list. Adobe also advises configuring schema fields and their allowed values before you create prompts, because a prompt loads its properties and vocabulary from the form.

### The limits Adobe documents

Treat this as the pre-flight checklist. Each item comes from Adobe's documentation.

| Limit | What it means for you |
|---|---|
| **Evaluates images only** | Documents, video and audio are not described by BAM. Use referenced properties for anything else it needs |
| **Overwrites existing values** | There is currently no option to populate only empty fields. Export metadata first, and design prompts to append where needed |
| **General-purpose model** | Highly specialised recognition, such as an exact SKU, may not be reliable |
| **Governance Brand Guidelines not applied automatically** | Put the brand context in the brand prompt itself |
| **Credits per generation** | Adobe's best practices warn that BAM can generate deterministic values, but each generation consumes credits |
| **Quality report updates overnight** | New results do not appear in the report immediately |
| **Large forms can error** | A metadata form with more than 1,000 nodes can cause an error when selecting a property; Adobe documents an OSGi setting for it |
| **Reduced metrics for HIPAA customers** | The GenAI metrics and quality report have significantly reduced functionality |

Read the second row twice. If your DAM already holds librarian-written descriptions and you reprocess the folder with a description prompt, the librarians' work is gone. Adobe's best practices show a workaround for multi-value fields: reference the target property in the prompt and instruct the model to return the existing values plus the new ones. That is a pattern you have to design in, not a default.

## How the layers interact: the reprocess trap

The diagram earlier is the model I use with clients. Reprocessing re-runs steps two to four. In practice this has four consequences:

1. **Smart Tags regenerate.** Any moderation you did, such as removing a bad tag or promoting a good one, is lost.
2. **BAM values are rewritten.** If the prompt changed since the last run, the values change. If it did not, the model may still produce slightly different output, because generation is not deterministic. Adobe notes that its example outputs can vary for that reason.
3. **Human edits to BAM's target properties are overwritten.** A person who corrected an alt text yesterday will see it replaced today.
4. **Load goes up.** Metadata writeback and asset microservices are resource-intensive at scale, and Adobe's metadata import and export documentation says that updating metadata for many assets at once can be resource-intensive, because of writeback through the asset microservices, and advises planning such operations for times of light load. That page covers bulk metadata updates in general rather than BAM, so treat it as the nearest source.

So the first governance rule is procedural: **reprocessing is a controlled change, not a housekeeping click.** Limit who can trigger it, scope it to folders with a processing profile that matches the intent, and record what was run and why.

A useful pattern is to keep human-curated values in properties BAM does not target, and let BAM write to its own fields. Then a reprocess cannot destroy curation, and a reviewer can compare the two.

## Design the metadata model first

BAM does not fix a weak metadata model. It makes a weak model produce wrong values at scale. Before any prompt, settle these decisions.

### 1. Which fields should AI fill at all?

I sort fields into four groups.

| Group | Examples | Who fills it |
|---|---|---|
| **Derivable by rule** | Product code from a file name, region from a folder path, a constant | A rule, script or import. BAM can do it, but each generation costs credits |
| **Visible in the pixels** | Alt text, scene, objects, colours, setting | Smart Tags or BAM with human spot-checks |
| **Needs business context** | Campaign, product line, region, activity | BAM with brand prompt and referenced properties, plus a review gate |
| **Carries legal or reputational weight** | Usage rights, licence, talent release, expiry | People, or an authoritative upstream system. Not AI |

The last row is the one to defend in the room. Expiry and rights metadata drive what gets published, so an AI guess there is a compliance risk, not a convenience. Adobe now also offers an AI-powered Digital Rights Management service that extracts usage rights from licence documents into metadata. Adobe's notes disagree on its status: the 2026.11.0 notes list it as generally available, while the current 2026.12.0 notes list it as limited availability for selected customers in North America. Treat it as AI-assisted extraction, with a named person approving every value before it drives publishing or expiry. It does not change the rule that people or a system of record own these fields. The [expiry and rights lesson]({{ '/learn/assets/expiry-and-rights-management/' | relative_url }}) explains why.

### 2. Scope your tag hierarchies

For tag fields, set a **root path** on the field so that BAM sees only the relevant branch of the tag tree, not the whole taxonomy. Give tags clear, descriptive titles, since modern models often map content to a well-named set without extra definition. Use leaf-only output where you do not want category tags returned. The [tags and taxonomy lesson]({{ '/learn/assets/tags-and-taxonomy/' | relative_url }}) covers the structure.

### 3. Add definitions only where the model confuses adjacent values

Adobe's guidance is to start with as little definition as possible, run the prompt, and add a definition for a value only where two similar values get confused. Write definitions that explain *how similar values differ*, rather than repeating general context. And remember: new tags or dropdown options are **not** picked up by existing prompts. Add them to the controlled vocabulary too, or add a step to your taxonomy change process.

### 4. Use a custom namespace for brand fields

Adobe suggests a custom prefix, such as `wknd:` in its tutorial, to keep brand-specific properties separate from standard ones. Register the namespace before you import or generate into it. It also makes the properties easy to spot in prompts and referenced properties.

## Writing prompts that survive contact with a library

A few habits make prompts maintainable.

**One prompt per property.** Not per value, not per product. Express when each value applies through controlled vocabulary definitions.

**Put the brand in the brand prompt.** For example, for a fictional outdoor retailer:

```text
We are Northwind Outdoor, a UK retailer. Write in plain, factual British English.
Do not use marketing adjectives. Mention safety equipment when it is visible.
The current campaign is "Autumn Trails 2027" unless the asset folder says otherwise.
```

**Give the model a way out.** Instructions such as "if the brief gives no usable location, leave the field empty" are better than a forced guess. Adobe's WKND tutorial uses exactly this pattern for a region field.

**Tell it what to trust.** When you reference a property from another system, say which source wins on a conflict. Adobe's example instructs: "If the brief and the image disagree, trust the image." The guidance is to treat referenced values as a supporting signal, especially when the referenced data was itself generated by AI or is outside your control.

**Test in the playground, then on real assets.** Prompt Playground previews output without writing metadata. Adobe's own advice is to treat it as a mandatory first step. If a production run behaves differently from the playground, stop and reconcile before you scale.

**Inspect what the model receives.** The playground has a way to view the prompt that BAM sends: the brand prompt is prepended to the property prompt, and the file name and path are included by default. That is worth knowing, because a messy file name becomes model input.

## The quality gate: how to know it is good enough

Adobe's best practices say it directly: generating metadata at scale is only as trustworthy as your review process, so build a quality gate first. Here is the gate I use.

**Step 1: a small first sample.** Pick about 20 representative existing assets and reprocess them with the profile. Upload one new asset and confirm automatic processing. Review the values on the properties page.

**Step 2: a labelled sample for measurement.** For fields you plan to rely on, have a person label a random sample, then compare. The sample size sets how precisely you can state accuracy. For a yes/no accuracy estimate at 95% confidence, the standard sample-size formula gives:

| Margin of error | Approximate sample size |
|---|---|
| plus or minus 10 points | 97 assets |
| plus or minus 7 points | 196 assets |
| plus or minus 5 points | 385 assets |
| plus or minus 3 points | 1,068 assets |

These figures come from the usual formula n = z squared times p(1-p) divided by e squared, with p = 0.5 as the cautious assumption and z = 1.96. Sample across file types, folders and campaigns, not only the easy assets.

**Step 3: use the quality report and confidence.** The Brand-Aware Metadata Manager has quality reports and GenAI metrics. Filter by date range and lower confidence, so reviewers spot-check what the model was least sure about, not every asset. The data updates overnight, so plan reviews for the next day.

**Step 4: set acceptance thresholds per field class.** There is no universal number. I agree thresholds with the DAM owner, for example:

| Field class | Example threshold before scaling | If below |
|---|---|---|
| Alt text | Reviewed sample passes brand and accessibility review | Tighten the brand prompt; keep a human review for hero assets |
| Controlled-vocabulary classification | High agreement with human labels on the sample | Add value definitions for the confused pairs |
| Region or campaign from context | Near-perfect, because it depends on inputs you control | Fix the inputs (folder, brief) before the prompt |
| Rights and expiry | AI may extract from licence documents, but a person approves | Keep human or system-of-record ownership |

**Step 5: get sign-off.** Adobe points out that approval of AI usage is frequently the real gate on going live. Plan it as a task with an owner and a date: legal, brand, accessibility and privacy all have a view.

**Step 6: scale in folders, not in one go.** Reprocess folder by folder with a profile whose brand prompt fits that folder, and keep the sample running as a regression check.

## Search: AI Search is only as good as the metadata it reads

Content Hub AI Search was listed as limited availability in the 2026.9.0 release notes and became generally available in 2026.10.0 (October 2026). It understands the meaning and intent behind queries rather than relying only on exact keyword matches. Adobe's search documentation describes it as a **hybrid**: the keyword (lexical) search is augmented with a vector-based semantic search, so enabling it adds results and never reduces the number returned. The embeddings are multilingual, and you can switch between AI Search and keyword search on the Search tab of the Content Hub configurations (Adobe's Content Hub search page says it needs release 25520 or later and is rolled out in phases).

Three practical points:

1. **It reads your metadata.** The embeddings are built from metadata fields, starting with the AI-generated ones described above. If those fields are empty, wrong or full of internal codes, semantic search inherits the problem. That is the strongest argument for the metadata work above: BAM improves AI Search indirectly.
2. **Do not oversell typo tolerance or multilingual search.** Adobe's sources differ. The Content Hub search page (updated 7 December 2026) lists "interprets typos and spelling errors" and multilingual search as benefits. The Content Hub What's new page also mentions misspellings and synonyms. An Adobe knowledge-base article (30 September 2026) states that AI Search uses semantic matching and does not guarantee typo correction or identical results for misspelled queries, and that multilingual search is partially supported. The advice there is to use correctly spelled, descriptive terms and to use keyword search for exact metadata matching. I read the benefit lists as the intent and the knowledge-base article as the caution, and I keep the golden query test below either way.
3. **Test with a golden query set.** Collect 30 to 50 real queries from your users, record the expected assets, and compare keyword and AI results before you turn it on for everyone. Include misspellings and non-English terms, because those are where users will notice differences.

Content Hub and sharing are the subject of a separate post, [Content Hub vs Brand Portal vs Assets view]({{ '/blog/2026/12/content-hub-vs-brand-portal-vs-assets-view-sharing-assets-outside-the-dam/' | relative_url }}).

## Governance and risk

- **Human accountability.** AI proposes, a named role approves. Define who owns the prompt library, who approves changes and how a bad prompt is rolled back.
- **Backup before overwrite.** Because BAM overwrites, export the affected metadata to CSV before a large reprocess. Adobe's metadata export covers assets under a folder; the [metadata CSV checker]({{ '/tools/assets-metadata-csv-checker/' | relative_url }}) helps you validate a CSV you plan to import back, and the [bulk metadata lesson]({{ '/learn/assets/bulk-metadata-editing-and-import/' | relative_url }}) covers the mechanics.
- **Accessibility.** Alt text from AI still needs review for accuracy and tone. Poor alt text is an accessibility defect, which matters under the rules I covered in the [EAA enforcement post]({{ '/blog/2026/12/european-accessibility-act-enforcement-en-301-549-wcag-2-2/' | relative_url }}).
- **Brand and legal.** Smart Tags and BAM output can describe people, products or situations in ways you did not intend. Adobe's own guidance asks you to review tags for brand alignment. Decide which asset classes always get a human check.
- **Privacy and data location.** Check what leaves your environment, in line with your contract and Adobe's documentation, and record the decision.
- **Cost control.** Credits are consumed per generation. Estimate the number of assets times the number of properties before you approve a backfill, and use rules for deterministic fields.
- **Change management.** Prompts and vocabularies are configuration. Version them, review changes and test in a lower environment where you can.

## A rollout plan

| Phase | Duration | What happens | Exit criterion |
|---|---|---|---|
| **1. Model** | 2 to 3 weeks | Fix schema, tag hierarchies, controlled vocabularies, custom namespace; decide field ownership | Signed-off field list with owners |
| **2. Prototype** | 1 to 2 weeks | Prompts in Playground, brand prompt, referenced properties | Prompts behave on a hand-picked set |
| **3. Pilot** | 2 to 4 weeks | About 20 assets, then a labelled sample, quality report review | Acceptance thresholds met on the sample |
| **4. Scale** | Folder by folder | Reprocess with scoped profiles during lean hours | Regression sample stays within thresholds |
| **5. Operate** | Ongoing | Monthly sample, vocabulary updates, cost review | Quality and cost reported to the DAM owner |

The durations are my planning assumptions from past projects, not Adobe figures. Adjust them for library size and review capacity.

## A decision guide

| If this is true | Prefer |
|---|---|
| The value can be derived from a file name or folder path | A rule or import |
| You only need generic discovery on a new library | Smart Tags, with moderation understood to be lost on reprocess |
| The field needs your brand voice or vocabulary | BAM with a brand prompt and controlled vocabulary |
| The correct answer depends on information outside the image | BAM with referenced properties, and an explicit "trust the image" rule |
| The field affects rights, expiry or compliance | A person or system of record; AI-assisted extraction only with human approval |
| Users search in several languages or by concept | AI Search, plus a golden query test and a keyword fallback |
| You must keep existing human values | A separate target property, or a prompt that returns existing plus new values |

## Mistakes I keep seeing

- **Starting with prompts instead of the model.** The vocabulary and schema decide the quality ceiling.
- **Reprocessing a whole library to "try it".** It overwrites values and resets moderation.
- **Asking AI to fill compliance fields.** Rights, licences and expiry are not a prompt problem.
- **No measurement.** "It looks good" is not a quality gate. Label a sample.
- **Forgetting new tags.** A vocabulary change without a matching prompt change leaves the model choosing from an old list.
- **Judging AI Search on perfect queries.** Test the misspelt and multilingual ones.
- **Ignoring cost.** Generating deterministic values with credits is an avoidable spend.

## For AEM teams

If you own a DAM on AEM Assets as a Cloud Service, the order of work is: audit the metadata model, move derivable values to rules, pick two or three fields where context matters, pilot BAM on one folder with a labelled sample, and measure. Keep a clear line between fields that machines may write and fields that people own. Then revisit search: once the metadata is trustworthy, AI Search has something good to read.

## Closing thought

AI metadata in AEM Assets is genuinely useful in 2026, and Adobe has been unusually clear about its limits: image-only, overwrite by default, credits per generation, a general-purpose model. The teams that benefit are the ones that treat it like any production change: a defined model, a tested prompt, a measured sample, a sign-off and a rollback. The ones that struggle click "reprocess folder" first and ask questions later.

If you are planning AI metadata for a large DAM and want an independent view of the model, the pilot and the governance, [get in touch](/contact/).

### References

- [Generate Brand-Aware Metadata](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/admin/brand-aware-metadata) (Adobe Experience League)
- [Brand-Aware Metadata best practices: a WKND tutorial](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/best-practices/brand-aware-metadata-best-practices) (Adobe Experience League)
- [Smart Tags for AEM Assets](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/smart-tags) (Adobe Experience League)
- [Understanding AEM Assets search](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/full-text-search) (Adobe Experience League)
- [Typo tolerance and multilingual search in AEM Content Hub AI Search](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-47405) (Adobe knowledge base)
- [2026.11.0 release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-11-0) (Adobe Experience League; Brand-Aware Metadata and AI-powered DRM under generally available features)
- [Enhance content discovery with AI-generated metadata](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/manage/enhance-content-discovery-with-ai-generated-metadata) (Adobe Experience League)
- [Search assets in Content Hub](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/content-hub/search-assets-content-hub) (Adobe Experience League)
- [2026.9.0 release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-9-0) (Adobe Experience League)
- [Current release notes for Adobe Experience Manager as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) (Adobe Experience League; 2026.12.0, AI-powered DRM as limited availability)
- [Import and export asset metadata in bulk](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/admin/metadata-import-export) (Adobe Experience League)
