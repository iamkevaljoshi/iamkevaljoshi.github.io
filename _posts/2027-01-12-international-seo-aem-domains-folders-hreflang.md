---
layout: post
title: "International SEO on AEM: domains vs folders, hreflang at scale and geo-redirects that don't hurt"
seo_title: "International SEO on AEM: URLs, hreflang and redirects"
description: "Choose AEM URLs for international SEO, map market variants with hreflang, and avoid geo-redirects that hide pages from users and search engines."
ai_summary: "International SEO starts with distinct, crawlable URLs for each language or regional version, then makes the relationship between equivalent pages explicit. Choose ccTLDs, subdomains or subdirectories based on market ownership, legal needs and operating cost rather than expecting one structure to guarantee rankings. Use valid language-region hreflang values, reciprocal annotations that include each page itself, and an x-default only for a real fallback such as a language selector. Keep each genuinely localized page self-canonical, avoid automatic IP or browser-language redirects, and test the rendered output. In AEM, MSM governs content reuse but does not guarantee complete hreflang output: Adobe documents a Core Components case where same-language branches can be collapsed to one alternate. Validate HTML and sitemap output, then monitor search visibility and conversions by market."
date: 2027-01-12 10:00:00 +0530
category: seo-ai-search
image: /assets/img/og/international-seo-aem-domains-folders-hreflang.png
tags: [International SEO, hreflang, AEM, MSM, Sitemap, Multilingual]
---

An international AEM site is not just one site with a language switcher. It is a set of URLs that need to tell users and search engines which market and language each page serves, while remaining reachable when the visitor is in the "wrong" country or using a different browser language.

The architecture choice is usually framed as a domain debate: country domains or folders? The more expensive mistakes tend to happen later: regional pages that share the wrong canonical, hreflang tags that point only one way, or an IP redirect that makes every visitor and crawler see the same version. This guide focuses on the URL, page-alternate and launch decisions. For the AEM content-authoring design itself, see [MSM and language copies in AEM as a Cloud Service]({{ '/blog/2026/11/aem-msm-language-copies-cloud-service/' | relative_url }}).

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Give each language or meaningful regional variant a stable URL.** Search engines cannot reliably discover versions hidden behind cookies or an automatic language redirect.
- **Choose the URL structure for operating reasons.** A country-code domain is a strong country signal; subdomains and subdirectories on a generic domain are both workable. Pick what your teams can maintain.
- **Separate language from market.** `en-GB` and `en-US` are distinct targets when content, offers, or fulfilment differ; language alone does not capture that difference.
- **Make hreflang reciprocal.** Every localized page should list itself and all equivalent versions, and each version should return the relationship.
- **Use x-default for a real fallback.** A country or language selector is a natural use; do not use it as a catch-all for unrelated pages.
- **Do not force a geo-redirect.** Offer a suggestion or a visible selector, and let people and crawlers reach every version directly.
- **In AEM, verify the rendered alternates.** MSM manages content relationships, but the Core Components behavior can produce incomplete hreflang when several pages share the same language code.

## First decide what is being localized

"Country site" can mean several different things:

| What changes | Example | Search relationship |
|---|---|---|
| Language only | English and French help pages for the same service | Separate language URLs; connect equivalent pages |
| Market only | English pages with different US and UK prices, shipping or terms | Separate regional URLs when the offer or page is genuinely different |
| Language and market | French for Canada and French for France | Separate locale versions, such as `fr-CA` and `fr-FR`, where the content is intended for those audiences |
| Nothing meaningful | Two URLs with the same language and the same page content | Choose one preferred URL; do not multiply near-identical pages just to create country folders |

This distinction determines whether you need a translation, a regional adaptation, a separate market site, or no second page at all. It also gives you a stable mapping for canonical and alternate links.

The locale should be visible in the URL or in other explicit signals. Google's guidance says that it tries to show the appropriate locale, and recommends locale-specific URLs rather than changing the page solely from browser settings or cookies. A visitor should be able to open, bookmark and share the UK product page without being silently sent to the US version.

## Choose a URL structure your organisation can run

The common choices are:

| Structure | Example | Strength | Cost and risk |
|---|---|---|---|
| Country-code domain | `example.fr` | Clear country association for users and search engines; can support a distinct local brand | Separate domain ownership, renewals, DNS, analytics and platform operations; some ccTLDs have eligibility rules |
| Subdomain | `fr.example.com` | Useful when a market needs technical or operational separation while remaining under a global domain | Separate routing, configuration and measurement can drift; the locale may be less obvious than a country domain |
| Subdirectory | `example.com/fr-fr/` | One domain and a clear path pattern; often simpler for central governance and shared components | Market boundaries are less isolated; the path taxonomy must stay consistent across teams |

There is no universally best choice. Google's Search Central documentation describes ccTLDs as a strong country signal and discusses the trade-offs of the different structures. Treat that as one input, not a ranking guarantee.

I usually start with a generic top-level domain and a predictable market-language path when the platform, analytics and content team are shared. I consider ccTLDs when the market has real autonomy: separate legal entity, brand, product catalogue, platform ownership or local operational needs. A subdomain can be a reasonable middle ground where deployments or teams need separation but the organisation wants one global domain.

Before deciding, answer these questions:

1. Is the URL serving a language, a country, or both?
2. Are product availability, pricing, shipping, legal text or support genuinely different?
3. Who owns the domain, translation, publishing and analytics for each market?
4. Can the CMS and CDN publish and maintain every locale consistently?
5. What is the migration and redirect plan if this structure changes later?

Do not create a new domain or folder just because a market exists. If the page is identical and the offer is identical, the extra URL adds maintenance without adding a useful user choice.

![International site structure options showing country domains, subdomains and subdirectories, followed by a reciprocal hreflang cluster and a user-controlled locale selector]({{ '/assets/img/blog/international-seo-aem/01-url-and-hreflang-architecture.svg' | relative_url }}){: width="1200" height="500" loading="lazy" decoding="async"}

## Build a locale map before building pages

Write down the URL, language, market, owner, canonical and equivalent pages for every locale. For example:

| Market | Language target | Example URL | Equivalent product page |
|---|---|---|---|
| United States | `en-US` | `https://www.example.com/us/en/products/widget/` | Same product, US price and availability |
| United Kingdom | `en-GB` | `https://www.example.com/gb/en/products/widget/` | Same product, UK price and terms |
| France | `fr-FR` | `https://www.example.com/fr/fr/produits/widget/` | French copy and French market offer |
| Fallback | `x-default` | `https://www.example.com/choose-country/` | A genuine selector, not a substitute product page |

These are illustrative URLs. Use a URL pattern that is stable, understandable and consistent with your information architecture. Keep a locale registry in the content platform or deployment process so that a page is not assigned a market code by guessing from its path.

The locale map should also define:

- which markets share a language master and which need local copy;
- whether the page is actually available in that market;
- what happens when there is no equivalent page in another language;
- who approves local product, legal and support differences;
- which alternate should be removed when a page is retired.

The alternative is a collection of ad hoc tags produced by templates, with no reliable record of whether the URLs are true equivalents.

## Hreflang: the rules that matter in production

Google supports `hreflang` in the page head, HTTP headers for non-HTML files, or XML sitemaps. Choose one implementation path that your team can generate and validate consistently. Using several paths at once usually creates more disagreement to debug, not more certainty.

For HTML, a page in a three-version cluster could contain:

```html
<link rel="alternate" hreflang="en-US"
      href="https://www.example.com/us/en/products/widget/" />
<link rel="alternate" hreflang="en-GB"
      href="https://www.example.com/gb/en/products/widget/" />
<link rel="alternate" hreflang="fr-FR"
      href="https://www.example.com/fr/fr/produits/widget/" />
<link rel="alternate" hreflang="x-default"
      href="https://www.example.com/choose-country/" />
```

The same set belongs on each equivalent page, including its own URL. In other words, the US page lists itself, the UK page and the French page; the UK and French pages return the same set. A one-way annotation is an incomplete relationship.

Use supported language and region codes: a language code from ISO 639-1, optionally followed by a region code from ISO 3166-1 Alpha 2, such as `en-GB` or `fr-CA`. A region alone is not a valid language target. Use `x-default` for a fallback page when none of the listed locales matches; it is especially useful for a language or country selector.

Practical rules:

- **Only connect real equivalents.** Do not point every regional home page at every other region's home page when the pages do not serve the same purpose.
- **Use absolute, canonical destination URLs.** Avoid staging hosts, redirects and URLs that return errors.
- **Include the current page.** Self-reference is part of the reciprocal set.
- **Keep the hreflang URL and canonical strategy aligned.** Each materially localized page should normally identify its own preferred URL. If two same-language regional URLs are substantially duplicate, decide which one is canonical rather than asking Google to index indistinguishable copies.
- **Do not confuse `lang` with `hreflang`.** The page's HTML `lang` attribute is useful for assistive technology and browser behavior; hreflang connects alternate URLs. Neither is a replacement for writing the page in the intended language.
- **Remember the sitemap trade-off.** Google requires every URL entry in an hreflang sitemap cluster to list every alternate, including itself. That can be easier to generate than editing each page head, but it makes sitemap output repetitive and requires the cluster to stay in sync.

For a small site, HTML tags are easy to inspect. For a large AEM estate, an XML sitemap may be easier to generate centrally. The right method is the one you can test after every publish.

## Geo-redirects: recommend a locale, don't trap people in one

An IP address is a weak proxy for a person's intent. A traveller may want the home-market site, a corporate VPN may put an employee in the wrong country, and a search crawler may only discover the version it was redirected to.

Avoid automatic redirects based only on IP location or browser language. Google specifically warns that these redirects can prevent users and search engines from viewing all versions. Instead:

1. Keep each locale URL directly accessible.
2. Provide a visible country/language selector on every market site.
3. If you suggest a different version, explain why and let the visitor decline.
4. Remember the choice only when the user asks you to, and provide a clear way to change it.
5. Make the selector link to the equivalent page when one exists, not always to the other market's home page.

Geo-targeted content can still be useful, for example showing the correct currency after a user selects a market. The problem is using location as an unchangeable gate that hides pages or changes the URL without a choice.

## AEM and MSM: the relationship is not the SEO output

Multi Site Manager is for managing content relationships and controlled reuse. The translation framework handles translation workflows. Neither guarantees that the public page has a complete, correct hreflang cluster.

The AEM-specific edge case is language-code collisions. Adobe documents a Core Components Page Model behavior where multiple site branches with the same language code can result in only one alternate URL for that code. A structure such as `/global/en`, `/gb/en` and `/us/en` may therefore not expose all the alternatives you intended. Where the pages genuinely target different English-speaking regions, distinct locale codes such as `en-GB` and `en-US` can represent that distinction; otherwise, a custom generator may be required.

This is why I treat the rendered `<head>` and generated sitemap as deployment outputs, not as assumed consequences of the AEM tree. A page can be configured correctly in MSM and still publish the wrong alternate set.

For the AEM content model, translation ownership and live-copy design, see [Multi-site management and language copies in AEM as a Cloud Service]({{ '/blog/2026/11/aem-msm-language-copies-cloud-service/' | relative_url }}). For the SEO output itself, test the actual published URLs with the [hreflang checker and generator]({{ '/tools/hreflang-checker-generator/' | relative_url }}) and [XML sitemap validator]({{ '/tools/sitemap-validator/' | relative_url }}).

## The launch checklist

Before a new locale or market goes live, check a representative set of page types:

| Check | What good looks like |
|---|---|
| Locale URLs | Each page has a stable, public URL; no cookie is required to see it |
| Content language | Visible content is clearly in the intended language and regional variant |
| Canonical | The canonical points to the chosen preferred URL for that page |
| Hreflang | Supported codes, absolute URLs, self-reference and reciprocal links |
| Fallback | `x-default` points to a real selector or defined default, where used |
| Redirects | No mandatory IP or browser-language redirect; old URLs have deliberate 301 mappings |
| Sitemap | Only canonical, indexable URLs are listed; hreflang clusters agree with page output |
| AEM output | The published head and sitemap include every intended locale, not just the first matching language code |
| User choice | The country/language selector is visible and takes users to equivalent content when available |

Test from outside the target region as well as inside it. A redirect that looks correct from a local office can conceal every other version from a crawler or customer elsewhere.

## What to measure after launch

Use Google Search Console and your analytics platform to watch the site by country, page and query. The exact report depends on your properties and tagging, but the questions should be consistent:

- Are the intended regional URLs receiving impressions for their market?
- Are impressions or clicks landing on the wrong language or country page?
- Are the alternate URLs indexable and returning the expected status?
- Are visitors switching markets because the default selection is wrong?
- Do localized pages convert, support or retain users as expected?

Treat hreflang errors as an engineering defect, but do not assume that fixing the tags alone will make a page rank. Search engines still need to crawl, understand and consider the page useful.

## Common mistakes

- **Picking a ccTLD because it "ranks better."** A ccTLD is a strong country signal, not a substitute for local content, links or operational readiness.
- **Using `en` for every English market.** If the offers or audience differ, create a proper regional target and distinct page where needed.
- **Using an invented locale code.** Validate the language and country components against the supported standards.
- **Putting all alternates on the home page only.** Hreflang is a page relationship; product pages need their own equivalent cluster.
- **Publishing one-way links.** Each URL must return the alternate relationship, including itself.
- **Using `x-default` as a magic "global" tag.** It is a fallback URL, commonly a selector, not an instruction to rank every page everywhere.
- **Redirecting every visitor by IP.** Make a recommendation and offer a choice instead.
- **Trusting the CMS tree without checking output.** Inspect the final response and sitemap generated for real pages.
- **Canonicalising every country page to the global page.** That can tell search engines to ignore a genuinely localized version. Decide whether the pages are duplicates or true regional alternatives first.

## For AEM teams

Decide the market model and URL pattern before creating live copies. Maintain a locale registry, ensure the page template or sitemap generator can emit the complete alternate set, and make validation part of release checks. Keep the country selector user-controlled and test published output across representative page types.

The existing [hreflang checker]({{ '/tools/hreflang-checker-generator/' | relative_url }}) checks pasted tags or sitemap alternates in the browser. The [sitemap validator]({{ '/tools/sitemap-validator/' | relative_url }}) checks sitemap structure and hreflang consistency. Use them on output from production or a representative build, not only on a hand-written example.

## Closing thought

International SEO is a systems problem disguised as a language problem. The content, URLs, canonical rules, hreflang clusters, redirects and AEM publishing model all need to agree. Make every locale reachable, make every relationship explicit, and test what actually ships.

### References

- [Managing multi-regional and multilingual sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites) (Google Search Central)
- [Localized versions of your pages](https://developers.google.com/search/docs/specialty/international/localized-versions) (Google Search Central)
- [Build and submit a sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) (Google Search Central)
- [Consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) (Google Search Central)
- [AEM Sites: hreflang generation with multiple pages sharing the same language code](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-50150) (Adobe Experience League)
- [Preparing content for translation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/reusing-content/translation/preparation) (Adobe Experience League)
