---
layout: post
title: "Digital accessibility for Indian banks and insurers: RBI, SEBI, IS 17802 and the accessible PDF problem"
seo_title: "Digital Accessibility for Indian Banks: RBI, SEBI, IS 17802"
description: "Digital accessibility for Indian banks and insurers in 2026: the Supreme Court ruling, RBI and SEBI requirements, IS 17802, KYC journeys and accessible PDFs."
ai_summary: "Indian banks, brokers and insurers now face a layered accessibility obligation. On 30 April 2025 the Supreme Court held in Pragya Prasun v Union of India and Amar Jain v Union of India that the right to digital access is part of the right to life under Article 21, and directed regulators to act. RBI's KYC Master Directions say no application from a person with a disability may be rejected without application of mind, with reasons recorded, and that liveness checks must not exclude persons with special needs. SEBI's circular of 31 July 2025 (with later extension circulars; the current deadline for appointing an IAAP auditor, auditing and remediating is 31 January 2027) requires regulated entities to make digital platforms accessible by design, undergo an accessibility audit by IAAP-accredited professionals including usability testing with persons with disabilities, publish documents as accessible tagged PDFs, and ensure newly procured solutions conform to WCAG, IS 17802 and GIGW; responsibility stays with the regulated entity. IS 17802 is India's adoption of EN 301 549 V3.2.1, whose web clauses are WCAG 2.1 Level A and AA. Teams should audit against WCAG 2.2 AA, fix KYC journeys and PDF templates first, and keep dated evidence. This is not legal advice."
date: 2026-12-11 10:00:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: digital-experience
image: /assets/img/og/digital-accessibility-indian-banks-insurers-rbi-sebi-is-17802.png
tags: [Accessibility, India, RBI, SEBI, IS 17802, WCAG, KYC, PDF accessibility, Banking]
---

For a few years I have been building accessibility tooling for banking and insurance teams, and the questions I get from Indian clients have changed. Until 2025 they were polite: "we should probably check our website". Since 2025 they are specific: "the regulator has told us to audit, our customer statements are PDFs, our KYC journey asks users to blink at a camera, and our vendor says they are compliant. What do we actually do?"

India now has a layered set of accessibility obligations that is easy to get wrong in both directions. Some teams assume nothing binds them yet. Others assume that buying an overlay or a one-time audit ends the matter. The reality sits in between, and a few of the requirements are unusually concrete: accessible tagged PDFs for circulars, an audit by accredited professionals, usability testing with people with disabilities, and KYC flows that do not exclude people who cannot blink on command.

This post sets out what I could verify from primary sources, what is secondary, how it translates into delivery work for a bank, broker or insurer, and where I could not confirm something. It is not legal advice; take your own counsel's reading of the texts. For component-level fixes on AEM and Edge Delivery Services, see [Accessibility on AEM: fix the component, not the page]({{ '/blog/2026/11/accessibility-on-aem-fix-the-component-not-the-page/' | relative_url }}), and for the European picture, [the EAA enforcement post]({{ '/blog/2026/12/european-accessibility-act-enforcement-en-301-549-wcag-2-2/' | relative_url }}).

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **The Supreme Court moved the baseline.** On 30 April 2025 it held that the right to digital access is part of the right to life and personal liberty under Article 21, in the cases brought by acid attack survivors and persons with visual disabilities about digital KYC. It directed the Government and regulators, including RBI and SEBI, to act.
- **RBI's KYC rules already say the important things.** The KYC Directions (2nd Amendment, August 2025) state that no application for onboarding or periodic KYC updation shall be rejected without application of mind, with reasons recorded by the officer, and that the liveness check shall not result in exclusion of persons with special needs.
- **SEBI's deadline is 31 January 2027.** SEBI's circular of 30 October 2026 extended the time to appoint an IAAP auditor, conduct the accessibility audit and remediate the findings to that date. Everything else in the earlier circulars is unchanged. See the deadline table below.
- **SEBI's circular of 31 July 2025 is the most concrete.** It requires accessible-by-design platforms, an accessibility audit through IAAP-accredited professionals including usability testing by persons with disabilities, accessible tagged PDFs for circulars and investor documents, and conformance of newly developed or procured solutions. Responsibility stays with the regulated entity.
- **IS 17802 is the technical reference.** Part 1 is a technical adoption of EN 301 549 V3.2.1, so for web content the bar is WCAG 2.1 Level A and AA. Build to WCAG 2.2 AA so that the next revision does not mean rework.
- **I could not verify an equivalent IRDAI circular.** The Department of Financial Services has published accessibility standards for the insurance sector, which I describe below. If you are an insurer, check IRDAI's current circulars and your RBI or SEBI obligations for group entities. Do not assume you are outside the scope.
- **Fix three things first:** KYC journeys, statement and notice PDFs at template level, and third-party journeys such as payment, video KYC and chat.
- **Keep evidence.** A dated audit, defect register, remediation plan and accessibility statement are worth more than a promise.

## What is binding and what is guidance

I find it useful to separate the layers. Binding sources can create liability. Guidance and standards tell you how to meet them.

| Layer | Source | Nature |
|---|---|---|
| Constitutional | Article 21 as read in the 30 April 2025 Supreme Court judgment | Binding principle with directions to the State and regulators |
| Statute | Rights of Persons with Disabilities (RPwD) Act, 2016 and the 2017 Rules | Binding. Secondary sources summarise rule 15 as pointing websites, apps and other ICT to IS 17802; read the Rules text with counsel |
| Banking | RBI circular RBI/2025-26/74 of 14 August 2025 and the RBI KYC Directions | Binding on regulated entities |
| Securities | SEBI circular SEBI/HO/ITD-1/ITD_VIAP/P/CIR/2025/111 of 31 July 2025 | Binding on SEBI regulated entities, named "mandatory compliance" in its title |
| Standard | IS 17802 Parts 1 and 2 (BIS), WCAG 2.1 and GIGW 3.0 | The technical yardsticks that the above point to |

![Layered view of Indian accessibility obligations from the Constitution and Supreme Court judgment through the RPwD Act and sector rules from RBI and SEBI to technical standards and what a bank or insurer must deliver]({{ '/assets/img/blog/digital-accessibility-indian-banks-insurers-rbi-sebi-is-17802/01-obligation-stack.svg' | relative_url }}){: width="1200" height="560" loading="lazy" decoding="async"}

## The Supreme Court judgment

The judgment of 30 April 2025 decided two petitions together, Pragya Prasun and others v Union of India and Amar Jain v Union of India (reported as [2025] 4 S.C.R. 2851, 2025 INSC 599). The petitioners included acid attack survivors with permanent facial and eye disfigurement and people with blindness or low vision. They challenged digital, electronic and video KYC processes that required, for example, a "liveness" check by blinking, because they could not complete them.

From the extracts of the judgment and the law-firm summaries I could access (I did not read the full text line by line), the points that matter for a bank or insurer are:

- The Court treated **digital access as an intrinsic part of the right to life and personal liberty** under Article 21.
- It tied the analysis to the RPwD Act, 2016 and the 2017 Rules, and to the State's obligation to make digital services inclusive.
- It issued directions to the Central Government and regulators, including RBI, SEBI and the telecom regulator, to frame and enforce accessibility requirements and to provide alternatives to inaccessible verification steps.
- The respondents argued that accessibility was a goal subject to progressive realisation. The practical effect of the judgment is that "we are working towards it" is a weak position for KYC journeys.

You do not need to read all of it to act. You do need to know that it is the reason regulators moved, and that it makes exclusion from digital KYC a rights issue, not a usability issue.

## RBI: the circular and the KYC Directions

**RBI/2025-26/74 of 14 August 2025.** RBI issued a circular titled "Compliance with Hon'ble Supreme Court Order dated April 30, 2025" in the Pragya Prasun and Amar Jain cases. Its addressees on RBI's website are all banks, NBFCs (including housing finance companies), all-India financial institutions, credit information companies, payment system providers and participants, and authorised persons in foreign exchange. I read the title and addressees on rbi.org.in. I could not read the measures on the page I fetched, so the following comes from secondary reporting (Taxguru and Moneylife): nodal officers for digital accessibility, periodic accessibility audits by certified professionals, alternatives to blink-based liveness, and blind users included in user acceptance testing of apps and websites. Confirm the wording on rbi.org.in.

**The KYC Directions.** On the same day RBI issued the Know Your Customer (2nd Amendment) Directions, 2025 (RBI/2025-26/75), and I read its disability language on rbi.org.in. Around 28 November 2025 RBI repealed the 2016 KYC Master Direction and replaced it with separate KYC Directions for each type of regulated entity, for example the Commercial Banks and NBFC KYC Directions, 2025 (as summarised by Taxguru and an NHB circular). Find the Directions for your entity type. The disability language below comes from the 2nd Amendment, and I have not re-checked the paragraph numbers in the consolidated Directions.

RBI's KYC text contains disability-specific language. Two lines matter most. The first says that no application for onboarding or periodic updation of KYC shall be rejected without application of mind, and the reasons for rejection shall be duly recorded by the officer concerned, with persons with disabilities named in the sentence. The second says: "The liveness check shall not result in exclusion of person with special needs."

What this means for delivery:

1. **A liveness step that cannot be completed must have an alternative route.** A mandatory blink, a fixed head turn or a time-limited face match is a design defect for some customers. The alternative must exist in the flow, not only in a branch office.
2. **Automated rejection needs a human override.** If a decision engine rejects a KYC application because the camera could not detect a face or a gesture, a person must be able to review it and record reasons. Build the review queue and the audit trail.
3. **Policy and product must match.** The KYC policy, the SOPs and the app need to say the same thing. I regularly see policies that mention alternatives while the app offers none.

As far as I could verify, RBI/2025-26/74 does not set a WCAG conformance level for bank websites in the way SEBI's circular does; its measures are about KYC and audits. Check RBI's current circulars and directions for your entity type, and the RPwD obligations that apply regardless.

## SEBI: the most concrete requirements

The SEBI circular dated 31 July 2025 applies to regulated entities: SEBI registered or recognised intermediaries (for example stockbrokers, mutual funds, KYC registration agencies) and market infrastructure institutions (exchanges, depositories, clearing corporations). From the circular's text and a law-firm summary of it, the requirements include:

- **Accessible by design.** Digital platforms (websites, mobile apps, portals) shall be designed to be accessible from the start.
- **A comprehensive accessibility audit** of digital platforms, **through professionals accredited by the International Association of Accessibility Professionals (IAAP)**. The audit follows the latest WCAG, GIGW and the RPwD Act and rules, and **includes usability testing by persons with disabilities**.
- **Accessible documents.** Circulars, notices and investor documents published as PDF or in other formats must follow accessible document standards: tagged PDFs, logical reading order, proper use of headings and alt text, following the PDF techniques referenced in WCAG 2.1.
- **Training.** Digital accessibility training must be part of internal programmes for employees and third-party providers involved in building and publishing content.
- **New and procured solutions.** Newly developed or procured digital solutions shall conform to the latest WCAG, IS 17802, GIGW and the RPwD Act and rules. For SaaS or customised SaaS, vendors must seek conformance by auditing their product against WCAG 2.1 or later.
- **Accountability.** The responsibility for ensuring accessibility of a digital platform lies with the regulated entity.

The last point is the one to put in front of your procurement team. A vendor's statement does not transfer your responsibility. The circular is explicit that it stays with you.

### SEBI deadlines (as of 24 December 2026)

SEBI has extended the timelines several times. I read the 30 October 2026 circular on sebi.gov.in; its reference table lists the earlier circulars.

| Date | SEBI circular | What it does |
|---|---|---|
| 31 Jul 2025 | SEBI/HO/ITD-1/ITD_VIAP/P/CIR/2025/111 | The original accessibility circular |
| 29 Aug 2025 | SEBI/HO/ITD-1/ITD_VIAP/P/CIR/2025/121 | Follow-up circular listed in SEBI's own reference table |
| 25 Sep 2025 | SEBI/HO/ITD-1/ITD_VIAP/P/CIR/2025/131 | Compliance guidelines page on sebi.gov.in |
| 8 Dec 2025 | HO/13/19/13(2)2025-ITD-1_VIAP/I/187/2025 | Listed in the table; I have not read it |
| 31 Jul 2026 | HO/(411)2026-ITD-5_DIV2/I/17922/2026 | Listed in the table; I have not read it |
| 30 Oct 2026 | HO/53/12/13(2)2026-ITD5-M2IPC/I/24856/2026 | Extends "Appointment of IAAP Auditor, Conduct of Accessibility Audit for the digital platforms and Remediation of findings from the Audit" to **31 January 2027**. All other provisions stay unchanged |

The circular is addressed to exchanges, clearing corporations, depositories, registered intermediaries, AMFI, APMI and the BSE supervisory bodies for investment advisers and research analysts. It does not state the earlier deadline. A single secondary source reports that the annual audit report has been deferred to 30 April 2027, but that comes from a news item about investment advisers and research analysts that I could not tie to the 30 October circular, and the circular itself does not mention it. Treat 30 April 2027 as unconfirmed and check with your compliance team. Each of the later circulars may change dates again, so check sebi.gov.in before you plan.

## Insurers and other regulated entities

The Department of Financial Services (Ministry of Finance) has published "Accessibility Standards and Guidelines for infrastructure and services in the Insurance Sector". Per summaries I could read, they were issued under the Accessible India Campaign, align with the RPwD Act, and mainly cover buildings and the delivery of services. A draft amendment to Rule 15 of the RPwD Rules would make such sector standards mandatory; I could not confirm that it has come into force, and I could not open the PDF itself, so read it directly. Separately, I searched for an IRDAI circular on digital accessibility with requirements comparable to SEBI's and did not find one I could confirm. That could mean there is none, that I missed it, or that obligations reach insurers through other routes: the RPwD Act and Rules, group entities regulated by RBI or SEBI, and the Supreme Court's directions to regulators. My advice to insurance clients is to treat the SEBI circular as the best available benchmark for what a regulator in this space expects, and to ask your compliance team to confirm the current IRDAI position in writing.

The same applies to NBFCs, payment banks and fintechs: identify your regulator, read its current circulars, and assume RPwD obligations apply regardless.

## The standards: IS 17802, WCAG and GIGW

**IS 17802** is the Bureau of Indian Standards standard for ICT accessibility, in two parts: Part 1 (2021) sets requirements and Part 2 (2022) sets how conformance is determined. The foreword of Part 1 describes it as the technical adoption of the European standard **EN 301 549 V3.2.1**, with modifications limited to the RPwD Act and India's official languages. For web content, the web clauses of EN 301 549 V3.2.1 are the WCAG 2.1 Level A and AA success criteria. IS 17802 also covers documents, software and mobile apps, so a banking app and a PDF statement are in scope, not only the website.

**WCAG 2.1 versus 2.2.** WCAG 2.2 is a superset of 2.1 apart from the removal of the obsolete 4.1.1 Parsing. Building to 2.2 AA satisfies 2.1 AA and avoids rework when standards catch up. The six new A and AA criteria are covered in my [EAA post]({{ '/blog/2026/12/european-accessibility-act-enforcement-en-301-549-wcag-2-2/' | relative_url }}): Focus Not Obscured, Dragging Movements, Target Size, Consistent Help, Redundant Entry and Accessible Authentication. Two of them, Redundant Entry and Accessible Authentication, are directly relevant to KYC and login.

**GIGW 3.0** (Guidelines for Indian Government Websites) targets government websites and is named in SEBI's circular alongside WCAG and IS 17802. Treat it as an additional reference where it applies.

## Where to start: three problem areas

### 1. KYC and onboarding journeys

These are the highest-risk flows because they are mandatory, time-pressured and often use cameras, OTPs and third-party components. A checklist I use in audits:

| Check | Why it matters | Related WCAG criteria |
|---|---|---|
| An alternative to gesture-based liveness | RBI: liveness shall not exclude; the Supreme Court case was about exactly this | Policy requirement, plus 2.5.1, 2.5.4 for gestures and motion |
| Camera and document capture instructions are available as text and audio, not only as an overlay graphic | Users with low vision or who cannot see the frame | 1.1.1, 1.3.3, 4.1.3 |
| OTP and session time limits can be extended or are generous | A narrow OTP window excludes slower users | 2.2.1 |
| Errors are specific and announced | "Verification failed" is useless to a screen reader user | 3.3.1, 3.3.3, 4.1.3 |
| No cognitive test to authenticate without an alternative | CAPTCHAs and puzzle steps exclude people | 1.1.1, 3.3.8 (WCAG 2.2) |
| Information is not asked for twice in one process | Repeating entry is hard for some users | 3.3.7 (WCAG 2.2) |
| A human can review and override a rejection, with reasons recorded | RBI language on application of mind | Process control |
| The whole flow works with a keyboard and a screen reader | Many assistive technology users do not use touch | 2.1.1, 2.4.3, 4.1.2 |

Test the journey end to end with people who use assistive technology, not only with automated tools. The SEBI circular requires usability testing by persons with disabilities for exactly this reason.

### 2. Statements, circulars and forms as PDFs

Banks and brokers publish enormous volumes of PDFs: statements, contract notes, circulars, KYC forms. SEBI names accessible tagged PDFs, logical reading order, headings and alt text. The mistake I see is fixing PDFs one by one. The fix belongs upstream.

1. **Inventory by generator.** List every system that produces customer-facing PDFs: statement engines, reporting tools, Word and InDesign templates, e-sign platforms.
2. **Fix the template, not the file.** If the generator can emit a tagged PDF with headings, table structure and a document language, correct the template once. If it cannot, that is a procurement finding.
3. **Test a sample from each generator.** My [PDF accessibility checker]({{ '/tools/pdf-accessibility-checker/' | relative_url }}) runs a first pass on tags, headings, alt text, tables, links, language and security settings, entirely in your browser. A pre-check is not a certification: follow it with a validator and a screen reader test.
4. **Triage the back catalogue.** You will not remediate ten years of statements. Prioritise by how often a document is requested and by regulatory sensitivity, and offer an accessible alternative on request.
5. **Check the document language.** For bilingual or Indic-language documents, set the language correctly, and mark language changes within the document so assistive technology pronounces text properly.

### 3. Third-party journeys

Payment gateways, video-KYC providers, chat widgets, e-signature and consent managers are where many failures sit, and the SEBI circular is clear that responsibility remains with you. Ask each vendor for a current Accessibility Conformance Report that names the product, version and standard, read what it says about the parts you embed, and test the integrated flow yourself. A vendor's "we are compliant" without a dated report is not evidence.

## Indian-language realities

This is the part most global guidance misses, so a short list from my own project experience:

- **Set `lang` correctly**, including on passages in Hindi, Marathi, Tamil, Bengali and other languages inside an English page. Mixed pages are normal in India.
- **Avoid text in images.** Offers and rate tables rendered as images in Devanagari or other scripts cannot be read by assistive technology unless the alt text carries the full content.
- **Test with the screen readers and voices your users actually have.** Support for Indian languages in text-to-speech varies by platform, so test on real devices, not only in a desktop browser.
- **Check fonts and line height** for complex scripts, because tight line spacing and small sizes hurt legibility.
- **Translate the accessibility statement and the support route**, not only the main content.

## Audit and evidence

For SEBI regulated entities the circular sets the shape: an audit by IAAP-accredited professionals, including usability testing by persons with disabilities. Whatever your regulator, a defensible record looks similar.

```yaml
- id: ACC-BANK-031
  journey: "Account opening, video KYC"
  standard_tested: "WCAG 2.2 AA, IS 17802"
  tested_on: 2026-11-20
  method: ["axe-core", "keyboard", "TalkBack + Hindi voice", "NVDA", "usability session with 3 participants"]
  finding: "Liveness step requires a blink; no alternative offered in the app"
  severity: "Blocker"
  owner: "KYC product"
  decision: "Add an assisted alternative route with human review"
  target_date: 2026-12-15
  evidence: "link to session notes and screen recordings"
```

Keep the register current, link it to your accessibility statement, and review it at least quarterly. A statement that says what you test against, when you last tested and what is still open is more credible than a claim of full compliance.

## A 90-day plan

| Window | Actions |
|---|---|
| **Days 1 to 15** | Name an owner. Inventory platforms, KYC journeys, PDF generators and third-party components. Read your regulator's circulars and confirm scope with legal |
| **Days 15 to 45** | Run a scoped audit of the KYC journey and the top five customer journeys. Test two PDF templates from each generator. Request vendor conformance reports |
| **Days 45 to 75** | Fix blockers: liveness alternatives, human review of rejections, shared components, PDF templates. Add checks to the definition of done |
| **Days 75 to 90** | Commission or schedule the formal audit including usability testing with persons with disabilities. Publish an accessibility statement and a feedback route. Start training for teams and vendors |

## Mistakes I keep seeing

- **Treating an overlay as compliance.** An overlay does not fix a KYC flow that requires a blink or a PDF with no tags.
- **Auditing the website and ignoring the app and PDFs.** IS 17802 and the SEBI circular both cover more than the website.
- **Relying on vendor statements.** SEBI's circular leaves responsibility with the regulated entity.
- **Fixing PDFs one at a time.** Fix the generator.
- **No human in the rejection loop.** RBI's language requires application of mind and recorded reasons.
- **Testing only in English.** Many customers will use Indian-language content and voices.
- **No evidence trail.** A good fix that nobody can prove is a weak position.

## For AEM teams

If your public site and customer portals run on AEM or Edge Delivery Services, fix at the component level, keep an accessibility check in the pull request, and govern documents at upload. For PDFs in a DAM, a practical control is to require an accessibility check before approval and to record the result as metadata, so that publication of a non-compliant statement is a visible exception rather than a silent default. The [accessible blocks lesson]({{ '/learn/eds/accessible-blocks/' | relative_url }}) and the [SEO and accessibility lesson]({{ '/learn/aem/seo-and-accessibility/' | relative_url }}) cover the component side, and the [accessibility checker]({{ '/tools/accessibility-checker/' | relative_url }}) gives a first automated pass on any page.

## Closing thought

The direction in India is clear: digital access is treated as a right, regulators have started to write it into specific obligations, and KYC and documents are where the pressure is greatest. The teams that will be comfortable are not the ones with the longest policy. They are the ones that fixed the liveness alternative, the PDF generator and the vendor evidence, and can show dated proof.

If you are planning an accessibility programme for a bank, broker or insurer and want a second opinion on scope and sequencing, [get in touch](/contact/).

### References

- [Pragya Prasun and others v Union of India; Amar Jain v Union of India, [2025] 4 S.C.R. 2851 (2025 INSC 599)](https://indian-supreme-court-judgments.s3.amazonaws.com/data/pdf/year=2025/english/2025_4_2851_2912_EN.pdf) (Supreme Court of India)
- [Reserve Bank of India (Know Your Customer) Directions, Master Directions](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12893) (Reserve Bank of India)
- [SEBI circular HO/53/12/13(2)2026-ITD5-M2IPC/I/24856/2026 of 30 October 2026: extension of timeline for compliance of digital accessibility circulars](https://www.sebi.gov.in/sebi_data/attachdocs/oct-2026/1793363799724.pdf) (SEBI)
- [RBI/2025-26/74 of 14 August 2025: compliance with the Supreme Court order of 30 April 2025](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=12892&Mode=0) (Reserve Bank of India)
- [Reserve Bank of India (Know Your Customer (KYC)) (2nd Amendment) Directions, 2025, RBI/2025-26/75](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=12893&Mode=0) (Reserve Bank of India)
- [Accessibility Standards and Guidelines for infrastructure and services in the Insurance Sector](https://www.financialservices.gov.in/beta/en/circulars/accessibility-standards-and-guidelines-infrastructure-and-services-insurance-sector) (Department of Financial Services)
- [SEBI compliance guidelines page on digital accessibility (published on sebi.gov.in under September 2025; the page title carries the 31 July 2025 date)](https://www.sebi.gov.in/legal/circulars/sep-2025/compliance-guidelines-for-digital-accessibility-circular-rights-of-persons-with-disabilities-act-2016-and-rules-made-thereunder-mandatory-compliance-by-all-regulated-entities-dated-july-31-2025-_96862.html) (SEBI)
- [India: SEBI mandates digital accessibility for all regulated entities](https://leglobal.law/2025/09/19/india-sebi-mandates-digital-accessibility-for-all-regulated-entities/) (L&E Global; law-firm summary)
- [India web accessibility law: RPwD Act, IS 17802, ACRs](https://accessibility.build/compliance/india) (accessibility.build; secondary source for rule 15 and the IS 17802 foreword)
- [IS 17802: India's ICT accessibility standard explained](https://www.vervali.com/in/blog/is-17802-accessibility-standard) (Vervali; secondary source)
- [What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) (W3C Web Accessibility Initiative)
- [WCAG 2.0 PDF techniques](https://www.w3.org/TR/WCAG20-TECHS/pdf) (W3C)
