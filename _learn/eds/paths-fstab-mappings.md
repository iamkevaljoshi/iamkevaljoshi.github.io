---
last_modified_at: 2026-12-24
title: "fstab, paths.json and content mappings"
description: "How Edge Delivery Services maps a content source to URLs: fstab.yaml mountpoints, AEM path mappings, folder mapping, and the move to the configuration service."
track: eds
level: 4
order: 20
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can explain how a URL on your site is connected to a document or page in the content source, and find where that configuration lives."
prereq: "Lesson 3, The code repository, the GitHub app and the content source."
terms:
  - { t: "Mountpoint", d: "A line in the old fstab.yaml that connected a URL path prefix on your site to a folder in a content source such as Google Drive or SharePoint. Today the content source is a setting in the configuration service." }
  - { t: "Path mapping", d: "A rule, used with AEM authoring, that says which content path in AEM becomes which URL on the site." }
  - { t: "Folder mapping", d: "A rule that lets one page serve content for a whole range of URLs below a folder. Adobe has marked it deprecated." }
  - { t: "Configuration Service", d: "An API on admin.hlx.page, with simple screens on tools.aem.live, that stores every site's configuration centrally. It replaced the configuration files in the repository." }
mistake: "Editing fstab.yaml or paths.json in the repository and expecting the site to change. File-based configuration is no longer supported, so nothing happens and the team loses hours wondering why."
try_it:
  - "Open your project repository and check whether an fstab.yaml exists. If it does, treat it as history, and write down the content source URL from the site configuration on tools.aem.live instead."
  - "Take one published URL, such as `/about`, and write the exact document or page it should come from."
  - "Open `/config.json` on your .aem.live site, if present, and see what the public configuration returns."
  - "Find your org and site on tools.aem.live (Site Admin) and write down which settings it shows: content source, code location and, if present, folder mappings."
quiz:
  - q: "What does a mountpoint in fstab.yaml do?"
    options:
      - "It connects a URL path prefix to a folder in the content source"
      - "It tells the CDN which origin server to cache"
      - "It lists the blocks a page is allowed to use"
      - "It decides which branch of the repository is published"
    answer: 0
    why: "A mountpoint links a URL prefix to a content folder. It has nothing to do with CDN origins, block lists or branches, which are handled elsewhere."
  - q: "A colleague edits fstab.yaml in the repository to change the content folder. What happens?"
    options:
      - "The change applies after the next code push"
      - "The change is merged with the service settings"
      - "The change is ignored, because the service settings take priority"
      - "The site returns an error until the file is removed"
    answer: 2
    why: "The configuration service is where the content folder is set, and its settings override the repository files. Adobe lists file-based configuration as no longer supported, so the old file is dead weight and the guidance is to delete it."
  - q: "You have 40,000 product pages from an API and want each to have a clean URL, be indexed and rank in search. Is folder mapping a good fit?"
    options:
      - "Yes, one template page serves every product with ideal SEO"
      - "No, it gives an effectively infinite URL space and is a poor fit for SEO needs"
      - "Yes, but only if you also add a sitemap per product"
      - "No, because folder mapping only works on staging sites"
    answer: 1
    why: "Folder mapping returns 200 for any URL below the folder, which suits authenticated apps but not pages you want indexed. The docs point to real per-URL content such as a custom content source or JSON2HTML for that."
  - q: "Which statement about path mappings is NOT true?"
    options:
      - "They help AEM authoring content appear at clean site URLs"
      - "They can map a configuration page to a config file"
      - "They can be stored in the configuration service for a site"
      - "They are required for every site that uses Google Drive"
    answer: 3
    why: "Drive and SharePoint sources are set as the site's content source, with no path mapping needed. Path mappings belong to AEM authoring, where the content tree has prefixes such as /content/site/ that you do not want in the URL."
go_deeper:
  - { title: "Repoless on AEM Edge Delivery Services: one codebase, many sites", url: "/blog/2026/10/aem-eds-repoless-one-codebase-many-sites/", why: "has a table of which config moved from files to the Configuration Service" }
  - { title: "Edge Delivery Services config helper", url: "/tools/edge-delivery-services-helper/", why: "generates the index and sitemap definitions you post to the configuration service" }
  - { title: "Next lesson: Metadata, indexing and helix-query.yaml", url: "/learn/eds/metadata-indexing-helix-query/" }
---
## The question: how does /about find its document?

You publish a document called `about` and visit `/about`. Something, somewhere, knows that this URL belongs to that document in that folder of that drive. That something is **configuration**, and on Edge Delivery Services it has lived in more than one place over time. Knowing which place is in charge on your project saves you from the most frustrating kind of bug: editing a setting that is no longer read.

Think of a building's directory board in the lobby. The room numbers are the URLs. The board says which company is behind each door. Mapping is the board.

## The old way: fstab.yaml

For Google Drive or SharePoint sites, the original setup was a file called `fstab.yaml` in the root of the code repository. The name comes from the Unix file that mounts disks. It "mounted" a content folder at a URL prefix:

```yaml
mountpoints:
  /: https://drive.google.com/drive/folders/your-folder-id
```

Here everything under `/` came from that one folder. A document called `blog/hello` in the folder became `/blog/hello`. You could mount a second folder at `/docs/` to give another team their own space, with its own permissions.

You will still meet this file in older repositories. It is history: Adobe's deprecation page lists file-based configuration as no longer supported. At the time of writing (December 2026) the Universal Editor starter, `adobe-rnd/aem-boilerplate-xwalk`, still has an `fstab.yaml` in its root as a bootstrap file, so seeing one does not mean the file is live.

## AEM authoring: path mappings

When content is authored in AEM, pages live under paths such as `/content/my-site/`. You do not want that in the URL. A **path mapping** says "strip this prefix". In the repoless blog post this looks like `"/content/brand/:/"`, which maps the AEM content root to the site root, and you can also map a configuration page to `/.helix/config.json`. In older setups these rules sat in a `paths.json` file in the repository. Today they are part of the site's configuration in the configuration service.

## Folder mapping: deprecated, handle with care

At the time of writing (December 2026), the [aem.live deprecation page](https://www.aem.live/docs/deprecation) lists folder mapping as deprecated. It is a deprecation notice, not a removal date. Adobe says existing projects that use it may need to migrate to a different solution in the future. Do not start new work on it. Plan to move to real content per URL, a custom content source or JSON2HTML.

Sometimes one page has to answer many URLs, say `/orders/123` and `/orders/456`, both served by a page at `/orders/default`. That is **folder mapping**. The docs are blunt: it is recommended only for narrow cases such as authenticated sites, or single-page apps with content that is not meant to be indexed. It creates an effectively infinite URL space that always returns a 200 status. For catalogues you want indexed, prefer real content per URL, a custom content source, or JSON2HTML (covered later in lesson 29).

## Where it lives now: the configuration service

Configuration moved from repository files and special spreadsheets into the **configuration service**, an API on `admin.hlx.page`. It is the default for every site, and the files it replaced (`fstab.yaml`, `helix-query.yaml`, `helix-sitemap.yaml`, `robots.txt` and the Sidekick config) are no longer read. Adobe's guidance is to remove them so nobody edits them by mistake.

For a simple change, use the screens on [tools.aem.live](https://tools.aem.live/): Site Admin for the site's content and code settings, the robots.txt editor, HTTP headers, and the Log viewer for finding what went wrong. For automation, call the Admin API. This sets the content source, with a placeholder token:

```bash
curl -X POST https://admin.hlx.page/config/{org}/sites/{site}/content.json \
  -H 'content-type: application/json' \
  -H 'x-auth-token: {your-auth-token}' \
  --data '{ "source": { "url": "https://content.da.live/acme/website/", "type": "markup" } }'
```

Be careful with live sites. Changing the content source gives the site a new content bus ID, so everything must be previewed and published again, and the index and sitemap definitions must be recreated. Adobe recommends creating a new site with the new content settings and switching the CDN origin once it is validated. The [configuration service setup page](https://www.aem.live/docs/config-service-setup) has the current endpoints.

So your first question on any project is "what does the site configuration say?" and not "what does fstab.yaml say?".

<details markdown="1">
<summary>Predict first, then reveal: you add a new market folder but the URL gives a 404</summary>

Which three things would you check, in order? First, that the page was **previewed and published**, since a document does nothing until then. Second, that the document sits under the site's configured content source, or is covered by a path mapping. Third, that you changed the site configuration, not an old repository file that is no longer read. Most 404s on a new section are one of these three.

</details>
