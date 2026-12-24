---
layout: post
title: "The European Accessibility Act after 18 months: real enforcement, EN 301 549 V4.1.1 and the move to WCAG 2.2"
seo_title: "EAA Enforcement 2026: EN 301 549 V4.1.1 and WCAG 2.2"
description: "What European Accessibility Act enforcement looks like in late 2026: the Carrefour court order, regulator findings, EN 301 549 V4.1.1 and a WCAG 2.2 plan."
ai_summary: "The European Accessibility Act (Directive 2019/882) has applied since 28 June 2025, and by late 2026 enforcement is real but patchy. All 27 Member States have notified transposition measures; there is no EU-wide enforcement dataset and the first Commission report is not due until 28 June 2030. The first notable private-sector case is the Caen court's 4 June 2026 interim order against Carrefour France: comply with the accessibility rules or pay 500 euros a day starting six months later, plus 10,000 euros that secondary sources describe as provisional damages. The Dutch regulator ACM reported in March 2026 that 61 percent of the largest online stores were not accessible, and on 15 December 2026 reported that an intervention with ten large webshops had fixed 98.4 percent of the problems found. EN 301 549 V4.1.1, published in September 2026, moves the EU standard from WCAG 2.1 to WCAG 2.2. At the time of writing (24 December 2026) it is not cited in the Official Journal under the EAA; ETSI's target for citation is 22 January 2027, which has moved twice. Teams on AEM and Edge Delivery Services should audit against WCAG 2.2 AA now, close six new criteria, keep an evidence register and publish an accessibility statement."
date: 2026-12-01 10:00:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: digital-experience
image: /assets/img/og/european-accessibility-act-enforcement-en-301-549-wcag-2-2.png
tags: [Accessibility, EAA, WCAG 2.2, EN 301 549, Compliance, AEM, Edge Delivery Services]
---

Eighteen months after the European Accessibility Act (EAA) started to apply, the question I hear from clients has changed. In mid-2025 it was "does this apply to us?" Now it is "are we actually going to be sued, and what exactly should we have on file when someone asks?"

The honest answer sits between the vendor marketing, which treats every site as a lawsuit waiting to happen, and the shrug that says nobody has been fined, so nothing needs doing. There is now a court order against a large retailer, a regulator report with an uncomfortable headline number, a new version of the technical standard and an expected citation of the new standard that has slipped into 2027 and could change what "compliant" means on paper.

This post sets out what has really happened, what has not, what the move from WCAG 2.1 to WCAG 2.2 means in practice and what I would do on an AEM or Edge Delivery Services programme this quarter. For the component-level fixes themselves, I already wrote [Accessibility on AEM: fix the component, not the page]({{ '/blog/2026/11/accessibility-on-aem-fix-the-component-not-the-page/' | relative_url }}); this post does not repeat them.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **The law applies, enforcement is uneven.** The rules have applied since 28 June 2025. All 27 Member States have notified national measures, but each country enforces through its own authorities, and there is no EU-wide enforcement dataset. The first Commission report on the Directive is not due until 28 June 2030.
- **There is a real court order.** On 4 June 2026 the Caen court ordered Carrefour France to bring its e-commerce site and app into line with the French accessibility rules, with a **500 euro per day** penalty starting six months later (about 4 December 2026), plus 10,000 euros that secondary sources describe as provisional damages. It refused to suspend the site.
- **Regulators are measuring.** The Dutch authority ACM reported in March 2026 that 61% of the largest online stores it tested were not digitally accessible, and said it may take enforcement action.
- **The standard is moving to WCAG 2.2.** EN 301 549 V4.1.1 was published in September 2026. It has not been cited in the Official Journal under the EAA as of 24 December 2026. ETSI's work-programme target for citation is now **22 January 2027**, after earlier targets of 30 November and 16 December 2026, and the Commission has published no date. Until it is cited, treat any "presumption of conformity" claim with care.
- **The delta is six criteria.** Against WCAG 2.1 AA, WCAG 2.2 adds six Level A and AA criteria (and drops 4.1.1 Parsing). They mostly hit sticky headers, small tap targets, drag interactions, repeated form entry, help links and login.
- **Evidence beats effort.** If a regulator or a claimant's lawyer asks, a dated audit, a defect register and a published accessibility statement are worth more than a promise to fix everything.
- **Do now:** test against WCAG 2.2 AA, fix the six new criteria at component level, check vendor conformance reports for the right product and version, and start a quarterly evidence cycle.

## What the EAA covers, in one paragraph

The EAA is Directive (EU) 2019/882. It sets accessibility requirements for a list of consumer products and services, including e-commerce, consumer banking services, e-books, electronic communications and some passenger transport services. Member States had to transpose it by 28 June 2022 and apply the rules from 28 June 2025. Microenterprises providing services are exempt from the requirements. A business can also argue that meeting a requirement would be a fundamental alteration or a disproportionate burden, but that is an assessment you must document, not a free pass.

Two points matter for architects. First, the obligation sits on the service provider, not on your CMS vendor. Second, "service" includes the digital front end: your website, app and checkout flow, plus the information you publish about them.

![Timeline of the European Accessibility Act from the 2022 transposition deadline to the 2030 end of transitional rules, with the June 2026 Caen order, the September 2026 publication of EN 301 549 V4.1.1 and the expected December 2026 citation]({{ '/assets/img/blog/european-accessibility-act-enforcement-en-301-549-wcag-2-2/01-eaa-timeline.svg' | relative_url }}){: width="1200" height="500" loading="lazy" decoding="async"}

## What enforcement actually looks like in late 2026

I rely on named courts and regulators here, because a lot of enforcement claims online cannot be traced to one.

### The Carrefour France order

On 4 June 2026 the Tribunal judiciaire de Caen, sitting as an urgent-applications judge, ruled in a case brought by the associations ApiDV and Droit Pluriel against Carrefour France (case 25/00691). The published decision records several points that matter beyond France:

- The court treated the retailer as subject to digital accessibility obligations since 28 June 2025 because of its turnover.
- Under the French consumer code, a site or app that meets EN 301 549 is presumed accessible, and by the same logic one that does not is presumed not to meet the requirements.
- Carrefour did not dispute that its own declaration showed conformity of 71.21% against the French RGAA reference. Audits had found 19 points of non-conformity.
- The court found a manifestly unlawful disturbance and ordered compliance under a penalty of **500 euros per day, starting six months after the order**, which is about 4 December 2026.
- Secondary reports say it awarded the associations 10,000 euros (described variously as provisional damages and damages for moral harm) and 3,000 euros in costs. I could not read the order itself, so treat the amounts and their label as reported, not confirmed.
- It rejected the request to suspend the site and app as disproportionate.

Three lessons. A self-declared partial conformity score is not a defence, it can be evidence against you. The remedy is time-boxed: courts give a runway, then a daily cost. And the claimants here were associations, not individuals, which means a single well-organised complaint can cover a whole site.

This was an interim order, not a final ruling on the merits. On 5 May 2026 the Tribunal judiciaire de Lille dismissed the same associations' interim claim against Auchan E-Commerce France (RG 25/01796). As reported, that ruling turned on a revenue threshold (Auchan's online revenue was below the 250 million euro level the court applied), not on a finding that the site was accessible. The associations dispute that reading. Outcomes therefore differ by case.

### The Dutch regulator's sweep

On 24 March 2026 the Dutch market authority ACM published results of its tests of about 100 of the largest online stores and some telecom and energy providers. Its headline: 61% of the largest online stores were not digitally accessible. It warned that companies that do not improve risk enforcement action. On 15 December 2026 ACM published the results of a follow-up: it had run an intervention from March 2026 with ten large webshops that had serious problems (Intergamma, Coolblue, MediaMarkt, Picnic, PLUS, Crisp, Jumbo, Domino's Pizza, Wehkamp and Belsimpel). The webshops averaged 37 problems each. ACM reports that 76.3% were fixed after 12 weeks and 98.4% after about 20 weeks. Seven webshops were fully fixed and three had one open point each, with a commitment to finish by the end of 2026. I found no published sanction. ACM also says it will hold a meeting for companies before summer 2027 and publish further studies.

### What has not happened

- **No EU-wide dataset.** Article 33 sets the first Commission report for 28 June 2030, so any "X% of sites comply" figure is a sample from one country or one vendor.
- **No business fine I could trace.** As of late November 2026, the tracker I cross-checked found no monetary fine issued by a national regulator on a business under an EAA law. That means none was found, not that none exists. Penalty levels do exist: Germany's national law, for example, provides for administrative fines up to 100,000 euros.
- **Enforcement against states, not businesses, at EU level.** The Commission has taken infringement action over late transposition. For example, in Case C-646/24 it sued Bulgaria in the Court of Justice (action lodged 4 October 2024, notice in the Official Journal on 9 December 2024). I have not confirmed a judgment in that case. The Commission's infringement register showed 13 cases still open at the end of November 2026, per the tracker I cross-checked, mostly about transposition gaps.

So: litigation by associations is the live risk, regulator sweeps are the next one, and fines on businesses are still mostly ahead. Planning for "nothing will happen" is a bet on the slowest of three enforcement routes.

## EN 301 549 V4.1.1: what changes and what is still uncertain

EN 301 549 is the European standard for ICT accessibility. Under the EAA, conforming to a harmonised standard whose reference is published in the Official Journal gives a **presumption of conformity** with the corresponding requirements. That presumption lasts only while the reference stays on the published list.

Where things stand as of 24 December 2026:

| Question | Answer |
|---|---|
| What is cited under the Web Accessibility Directive (public sector)? | V3.2.1, based on WCAG 2.1 |
| Is any edition cited under the EAA yet? | No. As summarised by usableaccess.io on 23 December 2026, neither V3.2.1 nor V4.1.1 is cited under the EAA, so there is no presumption of conformity yet |
| What is V4.1.1? | The edition published in September 2026, with the web requirements based on WCAG 2.2 Level AA and an annex mapping the standard to the EAA |
| When is citation expected? | ETSI's work-programme target is 22 January 2027 (as summarised by usableaccess.io, quoting ETSI work item 64282). That target has moved twice, from 30 November and then 16 December 2026. The Commission has published no date, so treat it as an expectation, not a fact |
| Which dates are in the standard itself? | National publication (DOP) 31 May 2027 and withdrawal of conflicting national standards (DOW) 31 May 2028. These are standardisation dates, not citation dates, and create no presumption of conformity |
| What about WCAG 3? | It is still a draft. W3C says WCAG 3 will not supersede WCAG 2, and regulations reference WCAG 2.x |
| What should I write in an accessibility statement? | State which edition and WCAG version you tested against, and do not claim a presumption of conformity until a citation exists |

Two practical consequences. First, if you were audited against V3.2.1, you were measured against WCAG 2.1. Once V4.1.1 is the cited reference, the benchmark becomes WCAG 2.2, and the gap is real work. Second, the safe position today is to **test against WCAG 2.2 AA and say so**. It also satisfies 2.1 AA, so you are covered whichever edition a regulator or court uses.

## The WCAG 2.1 to 2.2 delta in plain terms

WCAG 2.2 became a W3C Recommendation on 5 October 2023. It adds nine success criteria; six sit at Level A or AA, which is what the EAA cares about. It also removes 4.1.1 Parsing as obsolete.

| Criterion | Level | What it asks | Where it bites on AEM and EDS |
|---|---|---|---|
| 2.4.11 Focus Not Obscured (Minimum) | AA | A focused element is not entirely hidden by author-created content | Sticky headers, cookie banners and chat widgets covering focus |
| 2.5.7 Dragging Movements | AA | Any drag action has a simple pointer alternative | Carousels, sliders, sortable lists, map and image-compare widgets |
| 2.5.8 Target Size (Minimum) | AA | Pointer targets are at least 24 by 24 CSS pixels, or have enough spacing | Icon buttons, footer links, pagination, close buttons, tag chips |
| 3.2.6 Consistent Help | A | Help links appear in the same place across pages | Header and footer templates, chat launchers |
| 3.3.7 Redundant Entry | A | Do not make users re-enter information already given in the same process | Multi-step forms, checkout, address steps |
| 3.3.8 Accessible Authentication (Minimum) | AA | No cognitive test to log in unless an alternative exists | Login, MFA, CAPTCHAs, password fields that block paste |

The three that I find most often in audits are 2.4.11, 2.5.8 and 3.3.8, because they come from global patterns: a sticky header in the page template, small icon buttons in a shared block, and a login provider that is not under the site team's control.

### Fixing focus obscured by a sticky header

A header that stays at the top hides whatever receives keyboard focus as the page scrolls. One shared rule fixes the common case across every page:

```css
:root { --header-height: 4.5rem; }

html { scroll-padding-top: calc(var(--header-height) + 1rem); }

/* Anchors and focus scrolled into view will stop below the sticky header */
:target, :focus-visible { scroll-margin-top: calc(var(--header-height) + 1rem); }
```

The value must match the real header height, so set it from the header component, not each page. Test with a keyboard, by tabbing from the top and bottom of a long page. Cookie banners and chat widgets need their own check, because they sit above the content and can cover focus too.

### Fixing small targets in a shared component

Target size is a component fix, once. Give every icon-only control a minimum hit area, and keep the visible icon small if you like:

```css
.button-icon,
.pagination a,
.tag {
  min-inline-size: 24px;
  min-block-size: 24px;
  display: inline-grid;
  place-items: center;
}
```

The criterion has exceptions: inline links in a sentence, targets where the user agent controls the size, and targets spaced so that a 24 pixel circle centred on each does not overlap another target. Check the exceptions before you resize something that works.

## What to do on an AEM or Edge Delivery Services programme

### 1. Fix scope first

List every in-scope surface: the public site, authenticated areas, checkout, mobile apps and the PDFs and emails you send to customers. For each, decide whether it is within the EAA scope for your business, whether an exemption might apply, and who owns it. In a multi-brand estate this is usually the step that takes longest, because the answer differs by brand and country.

### 2. Test against WCAG 2.2 AA with a mixed method

Automated tools find a minority of issues. Use them to find the repeatable ones, then add keyboard, screen-reader and zoom testing on key journeys. My [accessibility checker]({{ '/tools/accessibility-checker/' | relative_url }}) runs axe-core against a page and also lists the manual checks it cannot do. For statements, circulars and forms delivered as PDFs, the [PDF accessibility checker]({{ '/tools/pdf-accessibility-checker/' | relative_url }}) does a first pass, and the [Indian banking and insurance accessibility guide]({{ '/blog/2026/12/digital-accessibility-indian-banks-insurers-rbi-sebi-is-17802/' | relative_url }}) covers that context.

### 3. Fix at component level and record it

Group findings by component, template or policy, as in the [component-first approach]({{ '/blog/2026/11/accessibility-on-aem-fix-the-component-not-the-page/' | relative_url }}). On Edge Delivery Services the block is the component, and the [accessible blocks lesson]({{ '/learn/eds/accessible-blocks/' | relative_url }}) shows the patterns. On AEM as a Cloud Service, the [SEO and accessibility lesson]({{ '/learn/aem/seo-and-accessibility/' | relative_url }}) covers Core Components and authoring guardrails.

### 4. Read vendor conformance reports correctly

A vendor's Accessibility Conformance Report describes the **product**, not your site. Adobe publishes one for Edge Delivery Services, dated December 2025, which reports against WCAG 2.0, 2.1 and 2.2 at A and AA, and against EN 301 549 V3.1.1 and V3.2.1. Read it in three layers:

- **The product's own interface.** The report lists partial support for some criteria in the authoring surfaces, for example images without text alternatives on some pages of the tools. These are the vendor's defects, and they matter if your authors use assistive technology.
- **Authored content.** The report separates what the platform allows authors to do from what your authors actually do. Your content team owns that part.
- **Your code.** Custom blocks, themes and third-party widgets are not in anyone's report but yours.

Ask each vendor for a report that matches the product **and the version you run**. A report for an older version does not cover the one you deploy.

### 5. Build an evidence register

Regulators and claimants' lawyers ask for evidence of effort and outcome. Keep it simple and dated. A small register per component or journey is enough:

```yaml
- id: ACC-2026-014
  item: "Header navigation (sticky)"
  wcag: ["2.4.11", "2.1.1"]
  standard_tested: "WCAG 2.2 AA"
  tested_on: 2026-11-18
  method: ["axe-core", "keyboard", "NVDA + Firefox"]
  result: "Fail: focus hidden under sticky header on anchor links"
  owner: "Platform team"
  fix_released: 2026-12-04
  retest_on: 2026-12-07
  retest_result: "Pass"
```

This register also feeds the statement.

### 6. Publish an accessibility statement that you can stand behind

State the standard you tested against (WCAG 2.2 AA, and the EN 301 549 edition if you reference one), the date of your last evaluation, known limitations with a fix date, an easy way to report a problem and a response time. Do not claim a presumption of conformity until a citation exists, and do not claim full conformance on the strength of an automated scan.

### 7. Set a cadence

Accessibility regresses when teams ship. Add the checks to your definition of done: a component-level check in the pull request, a journey test before release and a quarterly re-audit of the top flows. The [go-live checklist]({{ '/blog/2026/11/aem-go-live-checklist/' | relative_url }}) is a good place to add the gate.

## A decision guide for the next 90 days

| Your situation | Do this first |
|---|---|
| You have never audited against WCAG 2.2 | Run a scoped audit of your top five journeys and your shared header, footer and form components |
| You audited against WCAG 2.1 in 2025 | Re-test only the six new criteria across the same journeys, then fix at component level |
| You have a customer-facing PDF process | Audit the templates that generate statements and notices, not individual files |
| You rely on a third-party login or checkout | Request the vendor's WCAG 2.2 conformance report and test the integrated flow yourself |
| You sell in France, the Netherlands or Germany | Check the national regulator's guidance and expected declaration format, and keep your statement in the local language |
| You already published a partial conformity score | Add a dated remediation plan to the statement; a score without a plan is the weakest position |

## Mistakes I keep seeing

- **Treating the EAA as an overlay problem.** Accessibility overlays do not fix underlying component defects, and the Caen decision turned on conformance to the standard (EN 301 549), not on whether any tool was installed.
- **Publishing a percentage with no plan.** A declared conformity score without a fix list is evidence of known non-compliance.
- **Auditing once.** An audit is a snapshot. Without a cadence, the next release breaks it.
- **Ignoring the third-party layer.** Consent banners, chat widgets, payment forms and login providers are the usual source of 2.4.11 and 3.3.8 failures.
- **Quoting 2025 guidance in 2026.** Much written about "EN 301 549 V3.2.1 is the reference" will be out of date once V4.1.1 is cited. V3.2.1 is cited under the Web Accessibility Directive for public sector sites, not under the EAA.
- **Assuming the CMS vendor carries the risk.** The service provider carries it; the vendor's report is one input.

## For AEM teams

If you run AEM Sites or Edge Delivery Services for a covered business, the practical order is: sticky header and global navigation, forms and checkout, shared icon-button and tag components, then login and consent. Those cover most of the six new criteria with a handful of component changes, which is why the component-first approach is cheaper than page-by-page remediation.

{% assign video_post = site.posts | where: 'url', '/blog/2027/02/aem-dynamic-media-video-accessibility/' | first %}
{% if video_post %}For an AEM video workflow, see the [Dynamic Media video accessibility guide]({{ video_post.url | relative_url }}).{% endif %}

{% assign forms_choice_post = site.posts | where: 'url', '/blog/2027/03/aem-forms-vs-eds-forms/' | first %}
{% if forms_choice_post %}For form-specific trade-offs, see [AEM and EDS forms choices]({{ forms_choice_post.url | relative_url }}).{% endif %}

## Closing thought

The question is no longer whether the EAA will be enforced; it is who gets tested first and with what evidence. The Caen order, the Dutch sweep and the move to WCAG 2.2 all point the same way: test against the newer standard, fix at the component, keep dated evidence and say plainly in your statement what you have and have not achieved.

If you want a second pair of eyes on an accessibility plan for an AEM estate, [get in touch](/contact/).

### References

- [Directive (EU) 2019/882 on the accessibility requirements for products and services](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32019L0882) (EUR-Lex)
- [Case C-646/24, Commission v Bulgaria: notice of the action lodged 4 October 2024](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62024CN0646) (EUR-Lex, Court of Justice of the EU)
- [Tien grote webwinkels verbeteren toegankelijkheid](https://www.acm.nl/nl/publicaties/tien-grote-webwinkels-verbeteren-toegankelijkheid) (ACM, 15 December 2026, in Dutch)
- [EN 301 549 and EAA citation status](https://usableaccess.io/en-301-549-eaa-citation-status.html) (usableaccess.io; secondary source, status as of 23 December 2026, quoting ETSI work item 64282)
- [WCAG 3 Introduction](https://www.w3.org/WAI/standards-guidelines/wcag/wcag3-intro/) (W3C Web Accessibility Initiative)
- [Tribunal judiciaire de Lille, order of 5 May 2026 (Auchan)](https://www.village-justice.com/articles/urgent-decision-lille-mai-2026-apidv-droit-pluriel-auchan-commerce,57342.html) (Village de la justice; secondary commentary)
- [Tribunal judiciaire de Caen, order of 4 June 2026, RG 25/00691](https://www.courdecassation.fr/decision/6a21de72cdc6046d472e5ac7) (Cour de cassation)
- [European Accessibility Act Tracker 2026: transposition and enforcement](https://accessibility.build/research/european-accessibility-act) (accessibility.build; secondary source, reviewed 28 November 2026, used to cross-check the ACM, Lille and infringement-register details)
- [EN 301 549 v4.1.1 and WCAG 2.2: what changes for the EAA](https://accessibility.build/blog/en-301-549-v4-1-1-wcag-2-2-eaa) (accessibility.build; secondary source for the expected citation date)
- [EN 301 549 published](https://nda.ie/news/en301549-published) (National Disability Authority, Ireland)
- [What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/) (W3C Web Accessibility Initiative)
- [Adobe Experience Manager Edge Delivery Services Accessibility Conformance Report, December 2025](https://www.adobe.com/trust/accessibility/conformance/aem-edge-delivery-services-accessibility-conformance-report-december-2025.html) (Adobe)
