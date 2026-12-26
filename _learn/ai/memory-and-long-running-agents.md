---
last_modified_at: 2026-12-24
title: "Memory, compaction and long-running agents"
description: "Why a model has no memory beyond its context window, and the techniques that let agents work for hours: notes, compaction, sub-agents and checkpoints."
track: ai
level: 7
order: 42
minutes: 9
outcome: "By the end you can explain why long agent sessions get expensive and unreliable, and choose between notes, compaction, sub-agents and checkpoints to fix it."
prereq: "Lessons 35 (context engineering) and 40 (agent loops)."
terms:
  - { t: "Context window", d: "The text the model can see on one call: instructions, history, tool results and its own earlier output." }
  - { t: "Compaction", d: "Replacing a long history with a shorter summary so the agent can continue with room to spare." }
  - { t: "Context rot", d: "The tendency for answer quality to fall as the context fills with stale or irrelevant material." }
  - { t: "Sub-agent", d: "A separate agent run, with its own fresh context, that does one task and returns only a short result." }
  - { t: "Checkpoint", d: "Saved state that lets a stopped or failed run resume from a known point instead of starting again." }
mistake: "Assuming a bigger context window removes the need for memory design. Long contexts still cost more per turn, and quality can drop when the window is full of noise."
try_it:
  - "Take a 20-turn agent session you could imagine and estimate tokens per turn. Compute the total tokens sent across all turns."
  - "Write a `NOTES.md` file for a task you work on: goal, decisions made, next steps. This is a structured note an agent could re-read."
  - "Take a long chat you have had and summarise it in under 150 words. What did you have to drop?"
  - "Decide which of your tool results could be trimmed to one line after the model has used it."
  - "Split a big job into three sub-tasks that each need a clean context. Write what each returns."
  - "Design a checkpoint for a 1-hour task: what must be saved to resume it after a crash?"
quiz:
  - q: "A model finishes a chat and you start a new one. What does the model remember from the first?"
    options:
      - "Everything, because weights update as it chats"
      - "Only the key points it judged important"
      - "Nothing, unless your application stores it and puts it into the new context"
      - "The last 10 messages"
    answer: 2
    why: "Weights are frozen at inference. Anything that looks like memory is text your application saves and re-inserts. Products that 'remember you' do exactly this."
  - q: "An agent sends its full history on every turn, and each turn adds about the same number of tokens. How does total tokens sent grow with the number of turns?"
    options:
      - "Roughly with the square of the number of turns"
      - "Roughly in proportion to the number of turns"
      - "It stays constant"
      - "It halves each turn"
    answer: 0
    why: "Turn k sends about k units, so the sum is about k squared over two. That is why long sessions get expensive faster than they look. Linear growth would be true only if history were not re-sent."
  - q: "What is the main benefit of running a sub-agent for a messy research task?"
    options:
      - "The sub-agent has a larger context window"
      - "Its search noise stays in its own context, and the parent receives only a short result"
      - "Sub-agents never make mistakes"
      - "It avoids the need for tools"
    answer: 1
    why: "The value is isolation. Dozens of pages read by the sub-agent never clutter the parent. The window size is the same, and sub-agents can still be wrong."
  - q: "Compaction replaces the history with a summary. What is its main risk?"
    options:
      - "It can drop a detail that turns out to matter later"
      - "It makes the model forget how to use tools"
      - "It always increases cost"
      - "It changes the model weights"
    answer: 0
    why: "Summaries are lossy. Mitigate by writing key decisions and constraints into a notes file as you go. Compaction usually lowers cost, and it has no effect on weights."
go_deeper:
  - { title: "Lost in the Middle: How Language Models Use Long Contexts", url: "https://arxiv.org/abs/2307.03172", why: "evidence that position in a long context affects use of information" }
  - { title: "Building effective agents (Anthropic)", url: "https://www.anthropic.com/engineering/building-effective-agents", why: "ground truth at each step, and stopping conditions for long runs" }
  - { title: "Token counter", url: "/tools/token-counter/", why: "measure how big your own context really is" }
  - { title: "Next lesson: Project: build a tool-using agent and a small MCP server", url: "/learn/ai/project-tool-using-agent/" }
---
## The colleague with no memory

Picture a brilliant contractor who forgets everything each night. Every morning you hand over a folder: the brief, the notes, what happened yesterday. If the folder is thin, they miss things. If it is a thousand pages, they spend the day reading and still miss things.

That is an agent. The weights of a model are frozen at inference (lesson 29 covered where they come from), so nothing you say changes them. The only "memory" is whatever text is in the **context window** on this call. Everything else is a design problem for your code.

## Short-term and long-term memory

| Kind | Where it lives | Example |
|---|---|---|
| Short-term | The context window | The conversation so far, tool results |
| Long-term, file or database | Outside the model, read back when needed | A `NOTES.md`, a user-preferences table |
| Long-term, searchable | A vector index or full-text index | Past tickets retrieved with the RAG pipeline from lesson 36 |
| Weights | Training and fine-tuning | Rarely the right place for facts (lesson 37) |

Products that seem to remember you are doing the second or third row: storing text and inserting the relevant part into the next prompt.

## Why long sessions get expensive

The model has no state between calls, so an agent re-sends its whole history every turn. That makes cost grow faster than the number of turns.

Worked example. Suppose each turn adds about 4,000 tokens (a tool result and a reply). Turn 1 sends 4,000, turn 2 sends 8,000, and turn k sends 4,000 × k.

| After turn | Context sent that turn | Running total sent |
|---|---|---|
| 1 | 4,000 | 4,000 |
| 10 | 40,000 | 220,000 |
| 20 | 80,000 | 840,000 |
| 30 | 120,000 | 1,860,000 |

Thirty turns cost 1.86 million input tokens, not 120,000. The total grows with the square of the turn count. Prompt caching (lesson 45) reduces the price of re-sent text, but it does not make the context shorter, and a full context has a second cost.

## Context rot

Models do not use a long context evenly. Lesson 30 mentioned the "lost in the middle" finding (Liu and colleagues, 2023): facts in the middle of a long context are used less reliably than those near the start or end. Add stale tool output, abandoned plans and contradictory notes, and quality drops. People call this **context rot**. A bigger window raises the ceiling, but it does not clean the room.

## Four techniques

**1. Trim tool results.** Once the model has used a 5,000-token file listing, keep one line of it. Clearing old tool results is often the cheapest fix.

**2. Compaction.** When the context nears a threshold, ask the model to summarise the work so far, then start a fresh context with the summary plus the original instructions. Suppose we compact after turn 15, when the context is 60,000 tokens, down to an 8,000-token summary:

| Strategy | Total tokens sent over 30 turns |
|---|---|
| No compaction | 1,860,000 |
| Compact once after turn 15 | 1,080,000 |

The first 15 turns cost 480,000 either way. After compaction, turns 16 to 30 start from 8,000 instead of 60,000, which brings those turns down from 1,380,000 to 600,000. Compaction is lossy, so protect what matters: keep the goal, constraints and decisions verbatim.

**3. Structured notes.** Let the agent write to a file as it works: goal, decisions, open questions, next step. It re-reads the file after compaction or in a new session. This is the long-term memory pattern that coding agents use with files such as `NOTES.md` or `AGENTS.md`, and it survives crashes.

**4. Sub-agents.** For a messy side task, such as reading 30 web pages, start a separate agent with a clean context. It does the noisy work and returns a 200-word result. The parent's context stays small. The cost is more total tokens and an extra summary step that can lose detail.

<details markdown="1">
<summary>Predict first, then reveal: your agent has worked for 40 turns and now contradicts a decision it made at turn 5. What went wrong?</summary>

Most likely the decision is buried in the middle of a long context, or was lost in an earlier summary. Fixes: write decisions to a notes file at the moment they are made, restate that file near the end of the context on each turn, and compact or clear stale tool output before it piles up. A bigger model might help a little, but the cure is better memory design.
</details>

## Long-running means resumable

A run that lasts an hour will hit a rate limit, a network error or a bug. Design for that:

- **Checkpoint** after each meaningful step: save the plan, completed steps and notes to disk.
- **Make steps idempotent** where you can, so running one twice does no harm.
- **Set budgets:** a maximum number of steps, tokens and minutes, with a clear stop message.
- **Log everything,** including tool inputs and outputs, so you can see what a 200-step run did and replay it.
- **Keep a human gate** before irreversible actions, as in lesson 40.

## What comes next

You have now seen every piece: the tool loop, patterns, standard connectors and memory. In the project lesson you will build a small agent from scratch with a step limit and logging, then expose one of its tools as an MCP server.
