# Keval Joshi: personal site

A [Jekyll](https://jekyllrb.com) site served by GitHub Pages at <https://iamkevaljoshi.github.io/>. It has a profile, a blog, four free courses (Learn), a set of browser-based tools and a work page. There is no JavaScript build step: the browser scripts in `assets/js/` are plain files.

## Content model

| What | Where | Notes |
| --- | --- | --- |
| Profile text (Home, About, Experience, Certifications, Contact, FAQ) | `_data/profile.yml` | Written as quotable facts. Keep it accurate: it also feeds the JSON-LD, `llms.txt` and the search index. |
| Blog posts | `_posts/YYYY-MM-DD-slug.md` | Layout `post`. Categories come from `_topics/` (set `category:` to a topic slug). |
| Blog categories | `_topics/*.md` | One file per category page (`/blog/category/<name>/`). |
| Courses | `_data/courses.yml` and `learn/<track>/index.html` | Four tracks: `aem`, `eds`, `assets`, `ai`. `courses.yml` lists the levels and lesson slugs. |
| Lessons | `_learn/<track>/<slug>.md` | Layout `lesson`. Front matter holds `outcome`, `terms`, `try_it`, `quiz` and `go_deeper`. Progress is saved in the reader's browser only. |
| Tools | `_tools/<name>.html` | Layout `tool`. Front matter holds `description`, `faq` and `scripts`. Each tool's logic lives in `assets/js/tools/`. |
| Case studies | `_work/*.md` | Layout `case-study`. Only files without `draft: true` appear on `/work/`. The Work page hides the case-study section while there are none. |
| Shared UI | `_layouts/`, `_includes/`, `assets/css/site.css`, `assets/css/tools.css` | `_includes/schema.html` builds the JSON-LD for every page (see below). |

Page titles and descriptions: give every page a `description` of about 150 characters (the search snippet is cut at 160). The default title is `<page title> · Keval Joshi`. If that runs over 60 characters, set `seo_title` (no brand suffix is added when `seo_title` is set). Use ` · ` as the separator.

## Write a blog post

Add `_posts/YYYY-MM-DD-your-title.md`:

```markdown
---
title: "Your post title"
description: "About 150 characters that say what the reader will learn."
category: architecture
tags: [architecture, aem]
---
First paragraph (used as the excerpt).

## A heading
Body in Markdown. Fenced code blocks are highlighted.
```

Add `last_modified_at:` when you update a post. If a code sample contains `{{` or `{%`, wrap it in `{% raw %}` and `{% endraw %}`, or Liquid will try to run it.

## Scheduling and the daily rebuild

Jekyll does not publish posts dated in the future (the `future` setting is off). A post dated tomorrow stays hidden until a build runs on or after that date.

A normal "Deploy from a branch" Pages build only runs when you push, so it never rebuilds by itself. The fix is a GitHub Actions workflow that builds the site on push and once a day (04:35 UTC, so a post dated 10:00 IST goes live that morning). That workflow file is not in this repository. The owner holds it outside the repo at `my-site/owner-actions/pages.yml`, because pushing a file under `.github/workflows` needs a token with the `workflow` scope. The file's header comment lists the steps to switch it on: set Settings > Pages > Source to "GitHub Actions", add the file, then run it once with "Run workflow". To roll back, set the Source back to "Deploy from a branch". Until it is enabled, push any commit on or after a post's date to publish it.

## Structured data, search and AI files

- Every page gets one JSON-LD `@graph` from `_includes/schema.html`: `WebSite`, a `Person` (the full record on Home and About, a short reference elsewhere), `BreadcrumbList` and a page node. Posts add `BlogPosting`, lessons `LearningResource`, courses `Course`, tools `WebApplication`, and About adds `FAQPage`. Nodes link to each other with `@id`.
- `sitemap.xml` (jekyll-sitemap), `feed.xml`, `robots.txt`, `llms.txt` and the HTML `/sitemap/` page are generated at build time.
- Site search reads `/search.json` (built by `search.json`). Section text is trimmed to about 300 words per entry.
- After a big change, check the live page and the Schema Markup Validator, and submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Tests and checks

Run these from the repository root. Node 22 is used for the tests.

```sh
node --test tests/*.test.js          # unit tests for the tool logic, progress storage and JSON-LD
RUBYOPT=-EUTF-8 ruby ../tools-scripts/validate.rb   # content checks on lessons and tools
node scripts/check-all.mjs           # front matter, tool FAQs, Liquid in code samples, spelling
node scripts/check-links.mjs <built-site-dir> --anchors   # broken links in a scratch build
```

The validator lives one level up (`my-site/tools-scripts/validate.rb`), outside the site folder, and is run from there as shown.

## Preview locally

You need Ruby and the GitHub Pages gem set (Jekyll 3.10 with jekyll-feed and jekyll-sitemap):

```sh
jekyll serve            # http://127.0.0.1:4000/
jekyll build -d /tmp/site-build --future   # scratch build including future-dated posts
```

## Deploy

Pushing to `main` publishes the site. Today Pages builds from the branch (Settings > Pages > Deploy from a branch > `main` / root). Open a pull request from your working branch, check the build, then merge. After the Pages build finishes, open the live page and check it, especially code samples that contain Liquid-like text.
