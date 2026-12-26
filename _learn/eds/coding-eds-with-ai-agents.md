---
last_modified_at: 2026-12-24
title: "Coding Edge Delivery Services with AI agents"
description: "Give an AI coding agent the context it needs on Edge Delivery Services: AGENTS.md, Adobe's skills, MCP servers and a visual check before you review its work."
track: eds
level: 5
order: 30
minutes: 9
outcome: "By the end you can set up an AI coding agent for an Edge Delivery Services project, and explain what AGENTS.md, skills and MCP servers each add."
prereq: "Lessons 5 (local development), 8 (block JavaScript and CSS) and 15 (the loading model)."
terms:
  - { t: "AI coding agent", d: "A tool such as Claude Code, Cursor, Copilot or Codex that reads your repository, runs commands and edits files on your behalf." }
  - { t: "AGENTS.md", d: "A plain Markdown file in the repository that tells coding agents what the project is, how it is laid out and which commands to run." }
  - { t: "Skill", d: "A folder with a SKILL.md file: a reusable multi-step procedure that the agent loads only when a task matches it." }
  - { t: "MCP server", d: "A Model Context Protocol server that gives an agent extra tools, such as documentation search or browser screenshots." }
  - { t: "Context window", d: "The limited amount of text an agent can hold in mind at once. Instructions and tool descriptions all use part of it." }
mistake: "Letting the agent write blocks from guesswork. Without project context it may reach for Java or Sling ideas that do not exist on Edge Delivery Services, and without a way to see the page it cannot check its own CSS."
try_it:
  - "Open the AGENTS.md in the aem-boilerplate repository and list three rules in it that would stop an agent making a mistake."
  - "Check whether your own project has an AGENTS.md, a CLAUDE.md or both. If you use Claude Code, work out which file it will read."
  - "Run the skills list command from the adobe/skills README (npx skills add adobe/skills --list) and read the names of the Edge Delivery Services skills."
  - "Ask an agent to plan a small change to one block, without editing any code yet, and check the plan names the files it will touch."
  - "Run the site locally with the AEM CLI, take a screenshot of the block at localhost:3000 and give it to the agent with your request."
  - "Review the agent's diff by hand: run the linter and open the page yourself before you commit."
quiz:
  - q: "Why does an AI coding agent need project context on Edge Delivery Services?"
    options:
      - "It cannot write JavaScript without it"
      - "It may confuse the stack with the Java-based AEM stack, which has different rules"
      - "Edge Delivery Services blocks cannot be edited by tools"
      - "Context files make the model faster"
    answer: 1
    why: "Agents know a lot about AEM as a Cloud Service, which is Java, Sling and OSGi. Edge Delivery Services is plain HTML, CSS and JavaScript, so the agent has to be told which one it is working in."
  - q: "Your repository has both an AGENTS.md and a CLAUDE.md, and the CLAUDE.md does not mention the AGENTS.md. According to Claude Code's documentation, what does Claude Code read by default?"
    options:
      - "Only the AGENTS.md"
      - "Both files, merged together"
      - "Only the CLAUDE.md"
      - "Neither, until you run a setup command"
    answer: 2
    why: "Claude Code reads AGENTS.md by default only when there is no CLAUDE.md. If both exist it reads CLAUDE.md, unless that file imports AGENTS.md with @AGENTS.md."
  - q: "What is the main difference between AGENTS.md and a skill?"
    options:
      - "AGENTS.md is a map of the project, while a skill is a procedure loaded when a task needs it"
      - "AGENTS.md is for blocks and skills are for content"
      - "Skills replace AGENTS.md"
      - "AGENTS.md runs code and skills only describe it"
    answer: 0
    why: "AGENTS.md describes the project and its rules, and is read at the start. A skill holds detailed steps for one kind of task and is loaded only when the task matches, which keeps the context small."
  - q: "aem.live says an agent often guesses at how a page looks. What does it suggest?"
    options:
      - "Ask the agent to describe the CSS in words"
      - "Skip visual checks and rely on the linter"
      - "Give it screenshots of localhost:3000 or let it use browser automation"
      - "Publish to production and look there"
    answer: 2
    why: "Lint cannot tell you whether a block looks right. Screenshots of the local preview, or browser automation that takes them, let the agent see the result and correct its own CSS. You still review the page yourself."
go_deeper:
  - { title: "Coding AEM with AI agents: AGENTS.md, Adobe skills and MCP on AEM as a Cloud Service and Edge Delivery Services", url: "/blog/2026/11/coding-aem-with-ai-agents-agents-md-skills-mcp/", why: "setup for both stacks, sample AGENTS.md files and a review workflow" }
  - { title: "AI coding agents on aem.live", url: "https://www.aem.live/developer/ai-coding-agents", why: "Adobe's own setup guide for Edge Delivery Services" }
  - { title: "Next lesson: Capstone", url: "/learn/eds/capstone-build-launch-monitor/" }
---
## The problem: the agent does not know which AEM it is in

Ask an AI coding agent to add a block to an Edge Delivery Services project with no other context. There is a fair chance it suggests a Sling Model or an OSGi service. Those belong to AEM as a Cloud Service. On Edge Delivery Services there is no Java, only HTML, CSS and JavaScript.

The fix is not a cleverer model. It is better context. This lesson covers three kinds of it, plus a way for the agent to see its own work.

## AGENTS.md: the map

The AEM Boilerplate includes an `AGENTS.md` file. At the time of writing (December 2026) it covers rules such as these:

- Read an existing block before you change anything.
- Never edit `scripts/aem.js`, which is vendored.
- Treat the markup as supplied by the backend, and check it with `curl localhost:3000/x.plain.html`.
- Authors may leave cells out or add some, so decorate defensively.
- Scope CSS to the block name.
- There is no build step.
- A pull request needs a preview link, or it is rejected.

Treat this as a starting point. Adjust it for your project, keep it short and keep it in version control. A good first line says what the project is and what it is not, for example "Edge Delivery Services, plain HTML, CSS and JavaScript, not the Java stack".

Different tools look for different files. aem.live notes that Claude Code uses `CLAUDE.md` for the same purpose and suggests keeping both. Claude Code's documentation says it reads `AGENTS.md` when the repository has no `CLAUDE.md`. If both exist, it reads only `CLAUDE.md`, unless that file imports the other with `@AGENTS.md`. A one-line import avoids keeping two copies in step.

The boilerplate file also lists some configuration files as outdated, because configuration now lives in the configuration service. Check it against the lessons you have read, and update your copy when your project changes.

## Skills: the procedures

A skill is a folder with a `SKILL.md` file. The agent loads it only when a task calls for it. Adobe publishes skills in the `adobe/skills` repository, grouped into plugins. The Edge Delivery Services plugin is `aem-edge-delivery-services`. Other plugins cover content operations, personalisation, forms and project handover.

aem.live lists skills such as `create-site`, `content-driven-development` and `page-import`. Skill names change, and the repository README deliberately does not list them. To see what is current, run the list command from the README, `npx skills add adobe/skills --list`.

In Claude Code the install looks like this:

```bash
/plugin marketplace add adobe/skills
/plugin install aem-edge-delivery-services@adobe-skills
```

Other tools have their own commands, and the README says that `npx skills` and `gh upskill` copy only the skills, not any MCP servers or hooks. Read the README for your tool before you script it for a team.

## MCP servers: extra tools

An MCP server gives the agent extra tools. aem.live lists Context7 (indexed documentation), a Browser MCP (remote browser control and screenshots), the Experience Workspace MCP Server and the Helix MCP Server, which it marks as unofficial.

Every tool description uses part of the context window. aem.live says MCP tools fill it up, so disable the ones you do not use. Some servers also need a sign-in through Adobe or another provider, which an agent without a browser cannot complete.

## Visual checks: let it see the page

Block work is visual, and agents guess at appearance. aem.live suggests three ways to help:

1. Add screenshots of `localhost:3000` to the conversation.
2. Use browser automation such as `playwright-cli` or `agent-browser`.
3. Use an MCP server that takes screenshots.

An agent that can see the page can correct its own CSS. It also helps to point it at the documentation. aem.live says that if you ask about "EDS", an agent may find CDN vendors or medical results, so tell it to search the `www.aem.live` website. The site also publishes an `llms.txt` overview, which most agents do not read unless you point them to it.

## A safe working loop

1. Ask for a plan first: the files, the content structure and how you will check it.
2. Ask for small changes, one block at a time.
3. Run the linter and look at the page in a browser, on mobile width too.
4. Review the diff yourself, especially anything that touches loading phases, third-party scripts or `scripts/aem.js`.
5. If the agent got something wrong, update `AGENTS.md` so the next session does not repeat it.

The agent writes the first draft. You remain responsible for performance, accessibility and what ships.
