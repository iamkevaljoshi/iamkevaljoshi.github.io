---
layout: post
title: "The real cost of AI features: tokens, caching and model routing"
seo_title: "LLM Cost Optimisation: Tokens, Caching and Routing"
description: "Estimate AI feature costs transparently and compare prompt caching, response caching and model routing without sacrificing quality."
ai_summary: "Estimate AI feature cost using request volume, input and output tokens, cache reads and writes, retries and infrastructure. Prompt caching reuses provider-side prefix work; application response caching and model routing have different correctness, privacy and quality trade-offs."
date: 2027-03-20 10:00:00 +0530
category: ai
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
- Separate input, output, cached input and cache writes according to the provider's billing rules.
- Prompt caching reuses prefix computation; response caching reuses an answer and needs its own security and freshness controls.
- Route suitable tasks to a smaller model only after measuring quality and escalation costs.
- Budget for retrieval, infrastructure, evaluation, monitoring, retries and human review too.

![AI cost depends on traffic, token usage, cache behavior, model choice and operating costs.]({{ '/assets/img/blog/real-cost-of-ai-features/01-cost-drivers.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Start with a transparent estimate

For a single model with no cache, multiply request volume by average input and output tokens, then by their respective prices per million tokens. Add other costs separately. The following numbers are **invented for illustration**, not provider pricing:

| Monthly assumption | Value |
|---|---:|
| Requests | 100,000 |
| Input per request | 2,000 tokens |
| Output per request | 500 tokens |
| Input price per million tokens | $2 |
| Output price per million tokens | $8 |

Input costs 100,000 × 2,000 / 1,000,000 × $2 = **$400**. Output costs 100,000 × 500 / 1,000,000 × $8 = **$400**. Total model-token cost is **$800** before caching, retries, taxes and other services. An average hides long-tail requests; budget against observed percentiles and traffic spikes too.

Use the [token counter]({{ '/tools/token-counter/' | relative_url }}) to explore sample text. Its local OpenAI tokenizers count text only, not all chat formatting, images or tool definitions; Claude and Gemini counting requires a deliberate provider request using your own key. Do not paste sensitive material or use a key unless your policy permits it. Provider usage and current prices are the source for billing reconciliation.

## Distinguish the caches

| Technique | Reuses | Main risk or constraint |
|---|---|---|
| Provider prompt cache | Eligible unchanged prefix processing, not the final answer | Minimum length, expiry, cache-write charges and model-specific billing |
| Application response cache | A previously generated response | Wrong user, stale content, changed permissions or an unsuitable answer |
| Retrieval cache | Search results or evidence | Stale or unauthorized chunks if identity and index version are ignored |

For another **illustrative** calculation, assume 1,000 of the 2,000 input tokens are a stable prefix and 80% of those prefix tokens are billed as cache reads at $0.20 per million. Assume the other 20% and all remaining input are billed at the $2 regular rate and there are no separate write charges. Across 100,000 requests: 80 million cached tokens cost $16; 120 million regular input tokens cost $240; the same output costs $400. Total is **$656**, saving $144 versus $800 under these assumptions. Actual cache writes, expiry, partial matches, pricing and output changes can alter or erase the saving.

[OpenAI's prompt-caching guide](https://developers.openai.com/api/docs/guides/prompt-caching) describes matching prefixes and model-dependent rules; [Anthropic's guide](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) describes its cache controls and lifetimes. Check the current provider and model documentation, including data retention and cache isolation, before designing around a hit rate.

Put stable instructions before changing content where the API's rules allow, but do not weaken safety or mix tenants to increase hits. For application caches, include relevant identity, permissions, content version and configuration in the design; invalidate on content or access changes and test cross-user isolation.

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
