---
last_modified_at: 2026-12-24
title: "MCP, A2A and agent skills"
description: "The open standards for agents: MCP connects models to tools and data, A2A connects agents to each other, and Agent Skills package know-how in folders."
track: ai
level: 7
order: 41
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can explain what MCP, A2A and Agent Skills each solve, and pick the right one for a given integration problem."
prereq: "Lessons 39 and 40 on tool calling and agent patterns."
terms:
  - { t: "MCP (Model Context Protocol)", d: "An open protocol that lets AI applications connect to tools, data and prompts through a standard interface." }
  - { t: "MCP host, client and server", d: "The host is the AI application, it runs one client per connection, and each client talks to one server that exposes capabilities." }
  - { t: "A2A (Agent2Agent protocol)", d: "An open protocol for one agent to discover and delegate work to another agent, possibly built by a different team or vendor." }
  - { t: "Agent Skill", d: "A folder with a SKILL.md file of instructions, plus optional scripts and resources, that an agent loads when a task needs it." }
  - { t: "Elicitation", d: "An MCP feature that lets a server ask the user for more input in the middle of a task." }
mistake: "Treating MCP, A2A and skills as competitors. They sit at different layers: tools and data, agent-to-agent delegation, and reusable instructions."
try_it:
  - "List five tools or data sources your assistant of choice would need. Note how many applications you would need to connect each to."
  - "Compute the connectors needed for 4 AI applications and 5 tools, with and without a shared protocol."
  - "Browse modelcontextprotocol.io and find the three server primitives: tools, resources and prompts."
  - "For each of these, decide whether it is a tool, a resource or a prompt: run a SQL query, a file's contents, a reusable code-review template."
  - "Create a folder `my-skill/` with a `SKILL.md` that has a name, a one-line description and 10 lines of instructions for a task you repeat."
  - "Write down who you would trust to run an MCP server for you, and what you would check first."
quiz:
  - q: "Four AI applications each need to reach five tools. How many custom connectors without a shared protocol, and how many adapters with one?"
    options:
      - "9 without, 20 with"
      - "20 without, 9 with"
      - "20 without, 20 with"
      - "5 without, 4 with"
    answer: 1
    why: "Without a standard it is 4 times 5 = 20 pairings. With one protocol each side implements it once: 4 clients plus 5 servers = 9. The first option has the numbers swapped."
  - q: "Which problem is A2A designed for, as opposed to MCP?"
    options:
      - "Giving a model access to a file system"
      - "Letting one agent discover another agent and delegate a task to it"
      - "Packaging a reusable set of instructions"
      - "Compressing a prompt"
    answer: 1
    why: "MCP connects an application to tools and data. A2A connects agents to other agents, which have their own reasoning. Skills package instructions."
  - q: "What does an Agent Skill usually contain?"
    options:
      - "A trained set of model weights"
      - "A running server that must stay online"
      - "A folder with a SKILL.md and optional scripts and resources"
      - "A JSON Schema for one function"
    answer: 2
    why: "A skill is plain files. The agent reads the short description first and loads the full instructions only when relevant, which saves context. It involves no training and no server."
  - q: "You connect an agent to a third-party MCP server. What is the sensible security stance?"
    options:
      - "Trust it because the protocol is open"
      - "Trust it because it has many users"
      - "Treat its tools and their outputs as untrusted input and limit what the agent can do with them"
      - "Disable all authentication to reduce friction"
    answer: 2
    why: "An open standard says how to talk, not whether the other side is safe. Server descriptions and results can carry hostile instructions, so apply least privilege and confirmation for side effects (lesson 46)."
go_deeper:
  - { title: "Model Context Protocol", url: "https://modelcontextprotocol.io", why: "official documentation and the current specification" }
  - { title: "Agentic AI Foundation", url: "https://aaif.io", why: "the Linux Foundation body that now hosts MCP, A2A, AGENTS.md and Agent Skills among its projects" }
  - { title: "Agent Skills", url: "https://agentskills.io", why: "the open specification for SKILL.md folders" }
  - { title: "Coding AEM with AI agents: AGENTS.md, skills and MCP", url: "/blog/2026/11/coding-aem-with-ai-agents-agents-md-skills-mcp/", why: "how these pieces fit together in a real developer workflow" }
  - { title: "Agent-ready AEM site: structured content, NLWeb and WebMCP", url: "/blog/2026/11/agent-ready-aem-site-structured-content-nlweb-webmcp/", why: "the website side of the same story" }
  - { title: "Next lesson: Memory, compaction and long-running agents", url: "/learn/ai/memory-and-long-running-agents/" }
---
## The connector problem

Say you want your assistant to read your calendar, search your documents and query a database. Each AI application used to need its own custom connector for each tool. With 4 applications and 5 tools, that is 4 × 5 = 20 connectors, each with its own quirks, all maintained separately.

Standards fix this the way a common plug does. If every application speaks one protocol and every tool speaks the same one, you need 4 client implementations plus 5 server implementations, 9 in total. Add a sixth tool and it works with all four applications. Three open standards now cover different layers of this problem.

| Standard | Connects | Question it answers |
|---|---|---|
| MCP | An AI application to tools and data | "How does my app use this system?" |
| A2A | One agent to another agent | "How do agents discover and delegate to each other?" |
| Agent Skills | An agent to reusable know-how | "How do I teach it my way of doing a task?" |

## MCP: tools and data

The **Model Context Protocol (MCP)** is often described as a USB-C port for AI: one connector shape, many devices. It started at Anthropic in late 2024. At the time of writing (December 2026), it is governed as an open standard under the Agentic AI Foundation (AAIF), part of the Linux Foundation, so it is no longer one company's protocol.

It has three roles:

- **Host:** the AI application the user sees, such as a chat app, an IDE or your own agent.
- **Client:** a component inside the host that holds one connection.
- **Server:** a program that exposes capabilities. It can run on your machine or remotely.

A server offers three kinds of primitive:

| Primitive | Controlled by | Example |
|---|---|---|
| Tools | The model decides to call them | `search_files`, `run_query` |
| Resources | The application decides what to attach | A file, a database schema |
| Prompts | The user picks them | A "review this pull request" template |

Servers can also ask the user a question mid-task, a feature called **elicitation**, and the protocol covers authorisation for remote servers. (The older client-side features Roots and Sampling are now deprecated, which is one reason this lesson stays on the server side.)

Under the hood, MCP messages are JSON-RPC (a simple JSON request and response format). The tool definitions you saw in lesson 39 are what a server sends when the client asks for its tool list, so tool calling and MCP fit together: MCP is the standard way to get tools in, and your agent loop still does the calling.

Protocol details move quickly. Earlier versions opened every connection with an `initialize` handshake and kept a session. At the time of writing (December 2026), the current specification revision, dated 2026-07-28, is stateless: there is no handshake and no protocol-level session, and each request carries its protocol version and the client's capabilities. Servers must also answer a `server/discover` call that reports their versions and capabilities. Elicitation still exists, but a server now asks for more input by returning an interim "input required" result, and the client retries the request with the answer. Treat the details as something to check against the current specification at modelcontextprotocol.io rather than remember.

## A2A: agents talking to agents

MCP gives an agent tools. But what if the thing you need is another agent, built by another team, with its own model and its own tools? The **Agent2Agent (A2A)** protocol, introduced by Google in 2025 and now also hosted by the Agentic AI Foundation, standardises this. An agent publishes an "agent card" describing what it can do. Another agent finds it, sends it a task, and follows the task's progress without needing to know how the remote agent works inside. At the time of writing (December 2026), A2A has reached a 1.0 release.

Rule of thumb: if the other side is a function with a clear input and output, use MCP. If it is a collaborator that reasons and may take many steps, consider A2A.

## Agent Skills: packaging know-how

Neither protocol tells an agent *how your team does things*. **Agent Skills** do. A skill is a folder:

```text
code-review/
  SKILL.md        # name, description, instructions
  checklist.md    # optional extra resources
  scripts/lint.py # optional scripts the agent can run
```

The `SKILL.md` starts with a short name and description. The agent reads only those at first. If a task matches, it loads the full instructions, and reads the other files only if needed. This is context engineering (lesson 35) in practice: the agent carries a few dozen tokens per skill until one is needed, rather than every manual in full. The format is an open standard that Anthropic contributed to the Agentic AI Foundation in October 2026, and many agent products support it.

<details markdown="1">
<summary>Predict first, then reveal: which layer fits each need?</summary>

(1) Let the assistant query your company's orders database. (2) Make it always follow your release-notes style. (3) Let your travel agent hand a flight search to a specialist airline agent.

Answers: (1) MCP, a server exposing a read-only query tool. (2) A skill: it is instructions, not a connection. (3) A2A, because the other side is an agent. In practice one system often uses all three.
</details>

## Trust and safety

An open protocol makes connecting easy. That is also the risk. A server's tool descriptions and results are text that goes into your model's context, so a malicious or compromised server can try to steer your agent. Treat third-party servers like third-party code: check who wrote them, grant minimum permissions, and require confirmation for side effects. Lesson 46 covers this in depth, and the [database safety post](/blog/2026/11/letting-ai-agents-query-your-database-safely/) shows a concrete case.

## What comes next

You now have the pieces: a loop, patterns, and standard connections. Long tasks still hit a wall, because the model's working memory is its context window. The next lesson is about managing that.
