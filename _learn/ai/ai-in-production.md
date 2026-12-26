---
last_modified_at: 2026-12-24
title: "AI in production: cost, latency, caching and observability"
seo_title: "AI in production: cost, latency, caching, observability"
description: "Estimate what an AI feature costs per day, then cut that bill with caching, batching and routing, and watch it with traces, token counts and user feedback."
track: ai
level: 8
order: 45
minutes: 10
outcome: "By the end you can estimate the daily cost of an LLM feature from token counts, name four ways to reduce it, and say what to log so you can debug it."
prereq: "Lesson 25 on tokenisation and lesson 30 on inference efficiency."
terms:
  - { t: "Input and output tokens", d: "Tokens you send and tokens the model generates. Providers usually charge more per output token." }
  - { t: "Prompt caching", d: "Reusing the processed start of a prompt across requests, at a discount, when that start is identical." }
  - { t: "Model routing (cascade)", d: "Sending easy requests to a small cheap model and only hard ones to a large one." }
  - { t: "TTFT (time to first token)", d: "How long the user waits before the first word of the answer appears." }
  - { t: "Trace", d: "A record of every step in one request: prompts, tool calls, model responses, timings and token counts." }
mistake: "Estimating cost from the user's question alone. The system prompt, retrieved documents, tool definitions and conversation history usually dwarf it, and reasoning tokens are billed as output."
try_it:
  - "Open the token counter at /tools/token-counter/ and paste a realistic system prompt plus a typical retrieved passage. Note the input token count."
  - "Estimate the output length of a typical answer in tokens (roughly 0.75 words per token in English)."
  - "Using the illustrative prices in this lesson, compute the cost of one request, then of your expected daily volume."
  - "Mark which part of your prompt is identical on every request. That is your cacheable prefix. Move anything that changes (user name, date) to the end."
  - "Decide which requests could wait hours (reports, bulk tagging) and be sent through a batch API."
  - "List the six fields you would log on every request: request id, prompt version, model, input tokens, output tokens, latency."
quiz:
  - q: "Why does prompt caching want the stable part of your prompt first?"
    options:
      - "Models read the start of a prompt more carefully"
      - "Providers refuse to cache user text"
      - "Short prompts are always cheaper"
      - "Caching matches an identical prefix, so one changed token early on invalidates everything after it"
    answer: 3
    why: "A cache hit needs the start of the prompt to match exactly. Putting the date or user name at the top breaks the match every time. The idea that models read the start more carefully is a different, unrelated claim."
  - q: "Users complain the assistant feels slow, though total generation time is fine. Which metric most likely explains it?"
    options:
      - "Cost per request"
      - "Time to first token, which can be fixed by streaming the answer"
      - "Tokens per second during decoding"
      - "Context window size"
    answer: 1
    why: "People judge responsiveness by when text starts appearing. Streaming shows words as they are generated, so the wait feels shorter even if the total is the same. Throughput matters, but it is not what they feel first."
  - q: "A cascade sends 70% of traffic to a cheap model and 30% to an expensive one. What is the main risk?"
    options:
      - "The cheap model's answers are cached forever"
      - "The expensive model becomes slower"
      - "Token counts become impossible to measure"
      - "The router sends hard requests to the cheap model and quality drops silently"
    answer: 3
    why: "Routing saves money only if the router sends the right requests the right way. You need an eval set that includes hard cases, and a log of the route taken, to see quality slipping."
  - q: "Which statement about AI cost is most accurate?"
    options:
      - "Cost is fixed once you choose a model"
      - "Output tokens and input tokens always cost the same"
      - "Price per token for a fixed level of capability tends to fall quickly, but total spend can still rise as usage and ambition grow"
      - "Reasoning tokens are free"
    answer: 2
    why: "Prices for a given capability have fallen fast, yet teams spend more because they run more requests, longer contexts and reasoning. Reasoning tokens are billed like output tokens, which is the opposite of free."
go_deeper:
  - { title: "Token counter", url: "/tools/token-counter/", why: "measure your own prompts before you estimate" }
  - { title: "LLM vs SLM: when to use large or small language models", url: "/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/", why: "the cost and latency case for smaller models" }
  - { title: "Next lesson: AI security: prompt injection, data leaks and guardrails", url: "/learn/ai/ai-security-prompt-injection/" }
---
## The problem: the bill that grew overnight

A prototype costs pennies. You launch to 10,000 requests a day and the invoice arrives. Nothing is broken. You just never multiplied. Production AI work is mostly unit economics: tokens in, tokens out, how often, how fast.

## Where the money goes

Providers charge per token, with separate rates for input and output. Output is usually several times dearer, because each output token needs a full forward pass while input tokens are processed together (lesson 30). Reasoning models (lesson 34) add hidden thinking tokens, which are billed as output.

The numbers below are **clearly illustrative, not real prices**. Real prices change often, so look up your provider's current page. Say the large model costs $2 per million input tokens and $10 per million output tokens.

**Worked example.** 10,000 requests a day, each with 2,000 input tokens and 500 output tokens.

| Item | Tokens per day | Price per million | Cost per day |
|---|---|---|---|
| Input | 10,000 × 2,000 = 20 million | $2 | $40 |
| Output | 10,000 × 500 = 5 million | $10 | $50 |
| **Total** | | | **$90 a day, about $2,700 a month** |

Notice that output is only 20% of the tokens but 56% of the cost.

## Four levers

**1. Prompt caching.** Most requests share a long identical start: system prompt, tool definitions, policy documents. Providers can reuse the processed prefix at a steep discount (typically a fraction of the normal input price, check your provider's terms). Put the static content first and the changing content last. Suppose 1,500 of the 2,000 input tokens are a stable prefix, read from cache at 10% of the input price. Input cost per day becomes 10,000 × (500 × $2 + 1,500 × $0.20) ÷ 1 million = $13, so the total falls from $90 to $63 a day.

**2. Batch APIs.** Many providers offer asynchronous batch processing, often at around 50% off, with results within hours. At the time of writing (December 2026) that is a common arrangement but not universal. If a job does not need an instant answer (nightly classification, report generation, running your eval set), the same $90 job costs about $45.

**3. Model routing.** Send easy requests to a small model and escalate hard ones. If the small model costs $0.20 and $1 per million input and output tokens, and takes 70% of traffic: small share is 7,000 × (2,000 × $0.20 + 500 × $1) ÷ 1 million = $6.30, large share is 3,000 × (2,000 × $2 + 500 × $10) ÷ 1 million = $27, total $33.30. That is a 63% saving, but only if quality holds. Always measure.

**4. Shorter everything.** Trim retrieved context to the best three chunks rather than ten. Remove unused tool definitions. Ask for concise output, or a structured format that avoids chatter. Cap reasoning effort for easy tasks.

These levers combine, but not freely. Caching and routing touch different parts of the bill, so you can stack them, while batching conflicts with anything interactive.

A broader pattern: the price of a *fixed* capability has dropped quickly as models and hardware improve, so last year's frontier ability is now cheap. But spending at the frontier has not fallen, because teams reach for the best model, longer contexts and more agent steps. Plan for the second effect as well as the first. The [LLM vs SLM post](/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/) has the decision framework.

<details markdown="1">
<summary>Predict first, then reveal: you double the retrieved context from 1,000 to 2,000 tokens. How much does input cost rise?</summary>

Our example has 2,000 input tokens per request in total, of which 1,000 are retrieved context. Doubling context makes the input 3,000 tokens, so input cost goes up 50% (from $40 to $60 a day), not 100%. Total cost goes from $90 to $110. The lesson: always compute against the whole prompt, not the piece you changed. If the extra context is also cache-friendly, the rise is smaller still.

</details>

## Latency

Two numbers matter. **Time to first token (TTFT)** is the wait before anything appears, driven by prompt length (prefill) and queueing. **Tokens per second** is how quickly the rest arrives, driven by the model size and decoding (lesson 30). A long answer from a big model might take ten seconds in total, yet feel quick if streaming starts after 400 milliseconds. Stream wherever a person is waiting. Shorter prompts, cached prefixes and smaller models all cut TTFT.

## Observability

You cannot fix what you cannot see. For every request, log a **trace**: request id, user or session id (handled according to your privacy rules), prompt template version, model and settings, the full prompt (or a redacted copy), each tool call and result, the response, input and output token counts, cost, latency and any error. Add **user feedback** (thumbs, edits, retries) and join it to the trace. Then you can answer the questions that matter: which prompt version caused the quality dip, which five users cost the most, which tool calls fail.

Sample traces into your eval set. Production is where the awkward cases live.

Once the system is running and cheap enough, a new problem appears: someone will try to make it misbehave. That is the next lesson.
