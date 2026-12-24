---
layout: post
title: "The real cost of AI features: tokens, caching and model routing"
seo_title: "LLM Cost Optimisation: Tokens, Caching and Routing"
description: "Estimate AI feature costs transparently and compare prompt caching, response caching and model routing without sacrificing quality."
ai_summary: "Estimate AI feature cost using request volume, input and output tokens, thinking tokens, cache reads and writes, retries and infrastructure, and check the multipliers that sit outside the headline price (batch, long-context tiers, tokenizer changes, tool overhead, data residency). Prompt caching reuses provider-side prefix work; application response caching and model routing have different correctness, privacy and quality trade-offs."
date: 2027-03-20 10:00:00 +0530
last_reviewed: 2026-12-24
category: ai
image: /assets/img/og/real-cost-of-ai-features.png
tags: [AI, LLM, Cost, Caching, Architecture]
---

An AI feature can be inexpensive in a demo and costly at scale. Conversation history, retrieved documents, retries and long answers all contribute tokens; model price is only one part of the bill.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>
{::options toc_levels="2" /}

## TL;DR

- Estimate spend using actual traffic and provider usage, not character counts alone.
- Separate input, output (including thinking tokens), cached input and cache writes according to the provider's billing rules.
- Check the hidden multipliers before you trust a headline price: thinking, batch, long-context tiers, tokenizer changes, tool overhead and data residency.
- Prompt caching reuses prefix computation; response caching reuses an answer and needs its own security and freshness controls.
- Route suitable tasks to a smaller model only after measuring quality and escalation costs.
- Budget for retrieval, infrastructure, evaluation, monitoring, retries and human review too.

![AI cost depends on traffic, token usage, cache behavior, model choice and operating costs.]({{ '/assets/img/blog/real-cost-of-ai-features/01-cost-drivers.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Start with a transparent estimate

For a single model with no cache, multiply request volume by average input and output tokens, then by their respective prices per million tokens. Add other costs separately. The following numbers are **invented for illustration**, not provider pricing:

| Monthly assumption | Value |
|---|---:|
| Requests | 100,000 |
| Input per request | 4,000 tokens (a 3,000-token stable prefix plus 1,000 tokens that change) |
| Output per request | 500 tokens |
| Input price per million tokens | $2 |
| Output price per million tokens | $8 |

Input costs 100,000 × 4,000 / 1,000,000 × $2 = **$800**. Output costs 100,000 × 500 / 1,000,000 × $8 = **$400**. Total model-token cost is **$1,200** before caching, retries, taxes and other services. If the model also uses thinking tokens, they are billed as output, so measure them (see the table below). An average hides long-tail requests; budget against observed percentiles and traffic spikes too.

Use the [token counter]({{ '/tools/token-counter/' | relative_url }}) to explore sample text. Its local OpenAI tokenizers count text only, not all chat formatting, images or tool definitions; Claude and Gemini counting requires a deliberate provider request using your own key. Do not paste sensitive material or use a key unless your policy permits it. Provider usage and current prices are the source for billing reconciliation.

## Distinguish the caches

| Technique | Reuses | Main risk or constraint |
|---|---|---|
| Provider prompt cache | Eligible unchanged prefix processing, not the final answer | Minimum length, expiry, cache-write charges and model-specific billing |
| Application response cache | A previously generated response | Wrong user, stale content, changed permissions or an unsuitable answer |
| Retrieval cache | Search results or evidence | Stale or unauthorized chunks if identity and index version are ignored |

For another **illustrative** calculation, use a 3,000-token stable prefix (for example a system prompt and tool definitions). Prefixes shorter than a model's minimum are not cached at all, so a prefix of around 1,000 tokens would never cache on some models. Assume invented rates of $2 per million regular input tokens, $2.50 for a cache write (1.25 times) and $0.20 for a cache read (0.1 times), and that 80% of requests hit the cache while the other 20% pay a write for the prefix:

- Prefix reads: 80,000 requests × 3,000 = 240 million tokens × $0.20 = **$48**.
- Prefix writes: 20,000 requests × 3,000 = 60 million tokens × $2.50 = **$150**.
- The 1,000 changing input tokens: 100 million tokens × $2 = **$200**.
- Output: **$400**, as before.

The total is **$798**, a saving of $402 against $1,200. The saving depends on the hit rate. If only 20% of requests hit and 80% pay a write, the prefix costs $12 in reads and $600 in writes, and the total rises to **$1,212**, which is more than no caching. Expiry, partial matches, pricing and output changes can all alter the result.

Minimum lengths, write charges and read discounts differ by provider and model. As of December 2026, Anthropic documents a 5-minute write at 1.25 times and a 1-hour write at 2 times the base input price. Its cache reads cost 0.1 times the base price on most models, but 0.05 times on Opus 5.5 and 5.6 and Sonnet 5.5 and 5.6, and 0.025 times on Fable 5.1 and 5.2. Its minimum cacheable prompt is 512 tokens on the newest models, but 4,096 on Opus 4.5 and 4.6 and Haiku 4.5. OpenAI documents a 1,024 visible-token minimum for GPT-5.6 and later, with write charges of 1.25 times (30 minutes) or 2.5 times (12 hours), and no extra write charge on earlier models. Treat these as a snapshot and re-check them before you build a business case.

[OpenAI's prompt-caching guide](https://developers.openai.com/api/docs/guides/prompt-caching) describes matching prefixes and model-dependent rules; [Anthropic's guide](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) describes its cache controls and lifetimes. Check the current provider and model documentation, including data retention and cache isolation, before designing around a hit rate.

Put stable instructions before changing content where the API's rules allow, but do not weaken safety or mix tenants to increase hits. For application caches, include relevant identity, permissions, content version and configuration in the design; invalidate on content or access changes and test cross-user isolation.

## Hidden multipliers

Headline per-token prices leave out several factors that can change a bill by large factors. These come from Anthropic's pricing documentation as of December 2026. Other providers have their own rules.

| Factor | What the documentation says | Effect on cost |
|---|---|---|
| Thinking tokens and effort | Thinking tokens count as output tokens. Opus 5.5 and 5.6 cannot turn thinking off, and Opus 5.6, Opus 5.5 and Haiku 5.5 default to `medium` effort | More output tokens per request than the visible answer suggests |
| Batch API | 50% discount on input and output tokens, for asynchronous work. It combines with caching. Fast mode is not available in batch | 0.5 times |
| Long-context tier | Claude Haiku 5.5 prices prompts over 100,000 tokens at $0.50 input and $2.50 output per million, against $0.10 and $0.50 below that. Cache reads and writes count towards the prompt length. Other Claude 4.6 and later models list the full 1M window at standard prices | 5 times on Haiku 5.5 above the threshold |
| Tokenizer change | Claude 4.7 and later models use a tokenizer that produces about 30% more tokens for the same text, depending on content | Up to about 1.3 times the tokens per text |
| Tool overhead | Sending any tool adds a system prompt of about 285 to 286 tokens on Opus 5.5 and 5.6, Sonnet 5.5 and 5.6 and Haiku 5.5, more on older models. The computer use toolset adds about 4,500 input tokens and the browser use toolset about 6,600 | Extra input on every request that includes tools |
| Data residency | US-only inference (`inference_geo`) applies 1.1 times to all token prices for Claude 4.6 and later models on the first-party API | 1.1 times |
| Fast mode | Opus 5.5 and 5.6 fast mode lists $8 input and $40 output per million tokens, against $4 and $20 | 2 times |
| Cache writes | 1.25 times (5 minutes) or 2 times (1 hour) the base input price | Writes cost more than ordinary input |

Multipliers can stack. For example, the documentation says caching multipliers combine with the batch discount and data residency. Work out each factor for your own model and settings, then check the result against the usage fields in real responses.

## Route by task, with a quality gate

Classify tasks by risk and difficulty. A smaller model may handle routine classification; uncertain or high-impact cases can escalate to a more capable model or a human. Measure both the router and downstream outcome on a representative, held-out set. Include the cost and latency of the router, retries and escalations. A cheap first call that frequently fails and triggers an expensive second call may cost more than a single capable call.

The [LLM versus SLM guide]({{ '/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/' | relative_url }}) covers model selection; [RAG evaluation]({{ '/blog/2027/03/evaluating-rag-assistants/' | relative_url }}) covers evidence, permissions and regression gates. Record cost per successful task alongside quality, latency and safety—not cost per call alone.

## Common mistakes

- **Ignoring output tokens and retries.** Measure all billable usage.
- **Assuming every prompt gets a cache hit.** Monitor real read and write counts.
- **Sharing responses across users without authorization checks.** Cache isolation is a security requirement.
- **Routing solely on model price.** Include escalation and failure rates.
- **Using public list prices as a contract.** Verify actual rates and terms.

Need help modelling an AI feature's operating cost? [Get in touch]({{ '/contact/' | relative_url }}).

### References

- [Prompt caching](https://developers.openai.com/api/docs/guides/prompt-caching) (OpenAI)
- [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) (Anthropic)
- [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [Effort](https://platform.claude.com/docs/en/build-with-claude/effort) (Anthropic)
