---
last_modified_at: 2026-12-24
title: "Workflows and agents: the patterns that work"
description: "The five workflow patterns and the autonomous agent loop from Anthropic's 'Building effective agents', plus how to decide which one a task needs."
track: ai
level: 7
order: 40
minutes: 10
outcome: "By the end you can name the common workflow patterns, tell a workflow from an agent, and choose the simplest design that solves a task."
prereq: "Lesson 39 on tool calling."
terms:
  - { t: "Workflow", d: "A system where your code fixes the sequence of steps and the model fills in each step." }
  - { t: "Agent", d: "A system where the model decides the next step itself, in a loop, using tools and feedback from the environment." }
  - { t: "Augmented LLM", d: "A model with added retrieval, tools and memory. The basic building block of both workflows and agents." }
  - { t: "Orchestrator-workers", d: "A pattern where one model call splits a task into subtasks, hands them to worker calls, and combines the results." }
  - { t: "ReAct", d: "Reason and act: the model alternates between a thought, a tool action and an observation. From a 2022 paper by Yao and colleagues." }
mistake: "Reaching for an autonomous agent because it sounds powerful, when a fixed three-step chain would be cheaper, faster and easier to test."
try_it:
  - "Pick a task you do weekly, such as triaging support emails. Write its steps as a numbered list."
  - "Mark each step as fixed (always the same) or open-ended (depends on what you find)."
  - "If every step is fixed, sketch it as a prompt chain. Where could a cheap programmatic check sit between steps?"
  - "If some steps are open-ended, decide which tools an agent would need and what would tell it to stop."
  - "Estimate the cost of failure: what is the worst thing a wrong step could do? Mark where a human must approve."
  - "Compute the success rate of your chain if each step is 95% reliable and there are 8 steps."
quiz:
  - q: "What most clearly separates a workflow from an agent?"
    options:
      - "Workflows use no language model"
      - "Who decides the sequence of steps: your code (workflow) or the model (agent)"
      - "Agents always use more than one model"
      - "Workflows cannot call tools"
    answer: 1
    why: "In a workflow the path is written by you. In an agent the model chooses it as it goes. Both can use tools and several model calls, so the tool count is not the difference."
  - q: "A task always runs three steps: extract facts, draft a summary, check the summary for missing facts. Which design fits best?"
    options:
      - "A fully autonomous agent with many tools"
      - "Orchestrator-workers with a dynamic number of workers"
      - "A prompt chain with a check between steps"
      - "A larger model with no structure"
    answer: 2
    why: "Fixed steps are exactly what a prompt chain is for. An autonomous agent adds cost and unpredictability for no gain; the tempting 'bigger model' answer skips the chance to check each step."
  - q: "Each step of an 8-step agent run is 95% reliable and the steps are independent. Roughly how often does the whole run succeed?"
    options:
      - "About 66%"
      - "About 95%"
      - "About 80%"
      - "About 40%"
    answer: 0
    why: "0.95 to the power 8 is about 0.66. Errors compound, which is why long autonomous runs need checkpoints. The tempting 95% treats the run as one step."
  - q: "Which situation most justifies an autonomous agent?"
    options:
      - "The steps are known in advance and never change"
      - "The task sends payments with no human review"
      - "The task is open-ended, the number of steps cannot be predicted, and mistakes are cheap to detect or undo"
      - "You want to avoid writing any tests"
    answer: 2
    why: "Agents suit open-ended problems with checkable results and bounded risk. Unreviewed payments are the opposite, and an agent needs more testing, not less."
go_deeper:
  - { title: "Building effective agents (Anthropic, December 2024)", url: "https://www.anthropic.com/engineering/building-effective-agents", why: "the source for the patterns in this lesson; short and worth reading in full" }
  - { title: "ReAct: Synergizing Reasoning and Acting in Language Models", url: "https://arxiv.org/abs/2210.03629", why: "the 2022 paper behind the reason-act-observe loop" }
  - { title: "Next lesson: MCP, A2A and agent skills", url: "/learn/ai/mcp-a2a-and-skills/" }
---
## Start with the dull answer

You want to process 500 customer emails a day. Do you build an "AI agent" that roams free with a mailbox, or a script that does three fixed things to each email? In most cases the script wins. It is cheaper, faster, and when it fails you know which step failed.

Anthropic's article *Building effective agents* (December 2024) makes this its main point: find the simplest solution, and add complexity only when it measurably helps. This lesson walks through the toolkit it describes, from simplest to most autonomous.

## The building block: the augmented LLM

Everything starts with a model that can retrieve information (lesson 36), call tools (lesson 39) and keep some notes (lesson 42). Call this the **augmented LLM**. Workflows and agents are two ways of arranging calls to it.

The dividing line is who controls the path. In a **workflow**, your code does. In an **agent**, the model does.

## Five workflow patterns

| Pattern | Shape | Use when |
|---|---|---|
| Prompt chaining | A, then B, then C, with optional checks between | A task splits cleanly into fixed steps, such as write then translate |
| Routing | Classify the input, send to a specialised prompt or model | Inputs fall into distinct types: refund, bug, sales question |
| Parallelisation | Run several calls at once, then combine (split into sections, or vote) | Independent subtasks, or you want several attempts for confidence |
| Orchestrator-workers | One call plans subtasks, worker calls do them, one call merges | You cannot know the subtasks in advance, such as edits across many files |
| Evaluator-optimiser | One call produces, another critiques, loop until good | Clear quality criteria exist and refinement helps |

Look at routing as an example. A cheap model classifies each email in a few dozen tokens, and only the "complex" ones go to an expensive model. That one pattern often cuts cost more than any clever prompt, and it links to the cost levers in lesson 45.

Prompt chains gain most from a **gate**: ordinary code that checks the output between steps. If the extracted date is not a valid date, stop or retry before the next step spends money on bad input.

## The agent loop

An agent drops the fixed path. Given a goal, it loops:

```text
observe the situation -> decide (think) -> act (call a tool) -> observe the result -> ...
```

This is the pattern from the **ReAct** paper (Yao and colleagues, 2022), and it is exactly the tool loop from lesson 39 run for many turns, with the model choosing what to do next each time. It stops when the model decides it is done, or when your code stops it: a step limit, a time limit or a budget. You always need one of those.

Good agents get honest feedback from the world at each step: a test run that fails, a search that returns nothing, a file that does not exist. Coding agents work well partly because compilers and test suites give clear, checkable signals.

## Worked example: why long runs are fragile

Suppose each step of an agent run is correct 95% of the time, and steps are independent. That sounds excellent. For a run of n steps, the chance that every step is right is 0.95 to the power n.

| Steps | Chance all correct |
|---|---|
| 1 | 95% |
| 5 | 77% |
| 8 | 66% |
| 10 | 60% |
| 20 | 36% |

Real steps are not independent and agents can recover from small slips, so treat these as intuition, not prediction. But the lesson holds: more autonomous steps means more places to go wrong, so shorten runs, add checks, and put a human checkpoint before anything hard to undo.

<details markdown="1">
<summary>Predict first, then reveal: a task has five steps, the first four fixed and the fifth "decide what to do next based on the result". Workflow or agent?</summary>

Build it as a workflow with one flexible step. Hard-code the four fixed steps. For the fifth, use a router (a small set of known next actions) if the options are few, or a bounded agent loop with a step limit if they are not. Mixing is normal. Only the open-ended part needs the autonomy, so only that part pays for it.
</details>

## When an agent is worth it

Use an agent when all of these are mostly true:

- The path cannot be written down in advance.
- Each step produces something you can check automatically.
- A wrong action is cheap to detect or undo.
- The value of the task justifies several times the cost and latency of one call.

Add human checkpoints for actions with side effects: sending messages, spending money, deleting data. Lesson 46 covers why this matters for security.

## Frameworks: handy, but not required

Agent frameworks handle the plumbing: the loop, message formats, retries, tracing. They can speed up a prototype. The risk, noted in the same article, is that extra layers hide the prompts and responses, making failures harder to debug. A sensible rule: begin by calling the model API directly, since the core loop is under 40 lines (you will write one in the project lesson), and adopt a framework once you know what it saves you.

## What comes next

Agents need tools, and every team was writing its own connectors. The next lesson covers the open protocols that standardise this: MCP for tools and data, A2A for agents talking to agents, and skills for packaging know-how.
