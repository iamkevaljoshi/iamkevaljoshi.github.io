---
last_modified_at: 2026-12-24
title: "Sitemaps, redirects and robots.txt"
description: "How Edge Delivery Services generates sitemaps from an index, manages redirects in a spreadsheet, and serves robots.txt from the configuration service."
track: eds
level: 4
order: 22
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can generate a sitemap from your index, add a redirect without code, and say where robots.txt is configured."
prereq: "Lesson 21, Metadata, indexing and helix-query.yaml."
terms:
  - { t: "Sitemap", d: "An XML file that lists the URLs of a site so search engines can discover them." }
  - { t: "sitemap.yaml", d: "The sitemap definition stored in the configuration service. It tells the platform which index to read and where to write each sitemap, and replaces the retired helix-sitemap.yaml file." }
  - { t: "Redirects sheet", d: "A spreadsheet named redirects with Source and Destination columns, placed in the content root." }
  - { t: "robots.txt", d: "A plain text file that tells crawlers which paths they may fetch, and where the sitemap is." }
mistake: "Using wildcards in the redirects sheet, or redirecting every retired page to the home page. Wildcards are not supported there, and mass home-page redirects look like soft 404s to search engines."
try_it:
  - "Generate a sitemap definition with the Edge Delivery Services config helper, pointing at your /query-index.json, and add it through the configuration service."
  - "Open `/sitemap.xml` on your .aem.live site and check that it lists published pages."
  - "Create a spreadsheet named `redirects` with columns `Source` and `Destination`, and add one row."
  - "Preview it, check the redirect on the .page site, then publish and check on .live."
  - "Open `/robots.txt` and confirm it contains a Sitemap line with the full URL."
quiz:
  - q: "What do the Source and Destination columns of the redirects sheet hold?"
    options:
      - "Both are always full URLs"
      - "A regular expression and a replacement"
      - "A relative source path and a path or full URL as destination"
      - "A page title and its new title"
    answer: 2
    why: "Source is a relative path. Destination can be a relative path within the site or a full URL elsewhere. Regular expressions are not supported in the sheet."
  - q: "You have 300 retired URLs following the pattern /old/*. What does the documentation advise?"
    options:
      - "Put one wildcard row in the redirects sheet"
      - "Handle common patterns at the CDN and map the rest one by one"
      - "Redirect them all to the home page"
      - "Delete them and let search engines work it out"
    answer: 1
    why: "The sheet does not do wildcards, and the docs warn that pattern redirects can loop or land on 404s. CDN rules suit true patterns, while individual mapping keeps relevance. A home page dump is the exact thing to avoid."
  - q: "A page is published with robots set to noindex. How can the generated sitemap skip it?"
    options:
      - "It cannot, because sitemaps list everything published"
      - "Unpublish the sitemap and publish it again"
      - "Add the page to robots.txt as Disallow"
      - "Include a robots property in the index so the sitemap can see it"
    answer: 3
    why: "Sitemaps skip published noindex pages if the index has a robots column. robots.txt only controls crawling and would not remove the page from the sitemap."
  - q: "Your team edits robots.txt in the repository but the live file never changes. What is a likely explanation?"
    options:
      - "robots.txt is a configuration service setting now, so the repository file is not read"
      - "robots.txt cannot be changed after launch"
      - "The CDN deletes the file every night"
      - "The file must be edited in the sitemap spreadsheet"
    answer: 0
    why: "Every site now uses the configuration service, so robots.txt is a setting there and a repository copy is not read. Adobe's guidance is to remove the old file. The same applies to fstab.yaml, helix-query.yaml and helix-sitemap.yaml."
go_deeper:
  - { title: "llms.txt, AI crawlers and robots.txt: what to allow", url: "/blog/2026/11/llms-txt-ai-crawlers-robots-txt-what-to-allow/", why: "what to put in robots.txt today" }
  - { title: "AEM redirect map builder", url: "/tools/aem-redirect-map-builder/", why: "finds chains and loops, and exports an EDS redirects sheet" }
  - { title: "Edge Delivery Services config helper", url: "/tools/edge-delivery-services-helper/", why: "generates the sitemap definition and a validated redirects sheet" }
  - { title: "llms.txt generator and validator", url: "/tools/llms-txt-generator/", why: "builds a spec-correct llms.txt to sit beside robots.txt" }
---
## The problem: three small files that decide how you are found

After launch, three questions come up every week. How do search engines find new pages? Where does an old URL go? Which crawlers may visit? Each has a small answer on Edge Delivery Services, and none needs a code deployment.

## Sitemaps: generated from the index

With no configuration at all, the platform can publish a `sitemap.xml` listing published documents. For control, you point a sitemap at your index from lesson 21. The definition is stored in the configuration service as `content/sitemap.yaml`:

```yaml
sitemaps:
  default:
    origin: https://www.example.com
    source: /query-index.json
    destination: /sitemap.xml
    lastmod: YYYY-MM-DD
```

Post it with the Admin API. The token is a placeholder:

```bash
curl -X POST https://admin.hlx.page/config/{org}/sites/{site}/content/sitemap.yaml \
  -H 'content-type: text/yaml' \
  -H 'x-auth-token: {your-auth-token}' \
  --data @sitemap.yaml
```

Do not add a `helix-sitemap.yaml` to the repository, because file-based configuration is no longer supported. (At the time of writing, December 2026, the Universal Editor starter still ships one as a template leftover.)

`source` is the index to read and `destination` is the file to write. `origin` sets the host in the URLs, which matters because your pages are served from `.aem.live` internally. If the index has a `lastModified` property, the sitemap carries dates. If it has `robots`, pages marked noindex are skipped.

A single sitemap is limited to 50,000 URLs and 50 MB uncompressed, so large sites split by section. The docs show a sitemap index and language blocks with `hreflang` and `alternate`, which you will use in lesson 23.

## Redirects: a spreadsheet

Create a spreadsheet named `redirects` in the content root with two columns:

| Source | Destination |
|---|---|
| /old-pricing | /pricing |
| /blog/2019/launch | https://www.example.com/news/launch |

Only the sheet named `helix-default` is read. Preview first, check on `.page`, then publish. A redirect overrides a page at the same path, and removing the row restores the page unless it was unpublished.

Wildcards are not supported in the sheet. The docs advise against pattern redirects, since they can loop or send traffic to 404 pages. For a real pattern, use CDN rules. For a migration, map important URLs one to one. The site's [redirect map builder](/tools/aem-redirect-map-builder/) finds duplicates, chains and loops before you publish, and the config helper flattens chains.

## robots.txt

`robots.txt` is a plain text file at the site root. It used to sit in the repository. Now it is a configuration service setting: edit it in the robots.txt editor on [tools.aem.live](https://tools.aem.live/), or post it to `/config/{org}/sites/{site}/robots.txt` with `content-type: text/plain`. A typical file is short:

```text
User-agent: *
Allow: /

Sitemap: https://www.example.com/sitemap.xml
```

Use the full URL of the sitemap or sitemap index. Whether to allow AI crawlers is a business choice, covered in the llms.txt post below.

## What to check in the current docs

Index, sitemap and robots.txt all live in the configuration service. tools.aem.live has screens for the common tasks (Index Admin, the robots.txt editor, Site Admin, HTTP headers, Bulk operations and the Log viewer), and the [configuration service setup page](https://www.aem.live/docs/config-service-setup) shows each endpoint. Check it before you script anything, because tool names and endpoints can change.

<details markdown="1">
<summary>Why does this work without a deployment?</summary>

None of these files are code. The sitemap and index are data derived from published pages, the redirects sheet is content, and robots.txt is configuration. The platform reads them at publish time, so changes go live when you publish, not when you ship a release. That separation is deliberate: marketing can fix a redirect on a Friday without a pull request.

</details>
