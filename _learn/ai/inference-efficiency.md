---
last_modified_at: 2026-12-24
title: "Inside inference: KV cache, quantisation, mixture of experts and long context"
seo_title: "Inference: KV cache, quantisation, MoE and long context"
description: "Why serving an LLM is a memory problem: prefill versus decode, KV cache arithmetic, quantisation, mixture of experts, long context and speculative decoding."
track: ai
level: 5
order: 30
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can estimate the memory a model's weights and KV cache need, and explain how quantisation, grouped-query attention, mixture of experts and speculative decoding change the cost."
prereq: "Lessons 4 (memory of parameters), 26 (attention) and 27 (the block)."
terms:
  - { t: "Prefill and decode", d: "Prefill processes the whole prompt in parallel. Decode then generates one token at a time, reusing earlier work." }
  - { t: "KV cache", d: "Stored keys and values for every earlier token, so each new token does not recompute them." }
  - { t: "Quantisation", d: "Storing weights (and sometimes the cache) with fewer bits, such as 8 or 4 instead of 16, to save memory and bandwidth." }
  - { t: "Mixture of experts (MoE)", d: "A design where each token is routed to a few of many expert MLPs, so only a fraction of the parameters are active per token." }
  - { t: "Speculative decoding", d: "A small draft model proposes several tokens and the large model verifies them in one pass, keeping the output distribution unchanged." }
mistake: "Assuming the model weights are the only memory you need. At long context or high concurrency, the KV cache can be as big as the weights, or bigger."
try_it:
  - "Run the memory calculator below with your own numbers: change the layers, KV heads and context length."
  - "Set kv_heads to 32 (full multi-head) and compare with 8 (grouped-query). By what factor does the cache shrink?"
  - "Work out whether a 7B model in 4-bit fits in 8 GB of memory, leaving room for a 4,096-token cache."
  - "Open /tools/token-counter/ and paste a long document. How many tokens is it, and what fraction of a 128,000-token window?"
  - "Read the LLM vs SLM post and note one case where a small model on a laptop is the better choice."
quiz:
  - q: "Why is the KV cache used during generation?"
    options:
      - "It stores the model's weights in faster memory"
      - "It caches the final answers for repeated questions"
      - "It reduces the vocabulary size"
      - "It stores the previous tokens' keys and values so each new token only computes its own query, key and value"
    answer: 3
    why: "Because of the causal mask, earlier tokens never change, so their keys and values can be reused. This avoids recomputing the whole prefix at every step. It is not an answer cache."
  - q: "A model is quantised from 16-bit to 4-bit weights. What is the main effect?"
    options:
      - "The model gets four times more accurate"
      - "Weights take about a quarter of the memory, with a small accuracy loss that depends on the method"
      - "The context window grows four times"
      - "Nothing, because quantisation affects only training"
    answer: 1
    why: "Fewer bits means smaller files and less data to move per token, at some cost in precision. Context length is a separate matter and quantising weights does not enlarge it."
  - q: "In a mixture-of-experts model, what does 'active parameters' mean?"
    options:
      - "Parameters that have been trained"
      - "Parameters stored on the fastest GPU"
      - "Parameters in the attention layers only"
      - "The parameters actually used to process one token, a fraction of the total"
    answer: 3
    why: "The router sends each token to only a few experts. Compute per token follows the active count, but all experts still have to be held in memory, which is why MoE saves compute more than memory."
  - q: "Decoding one token at a time is usually limited by what?"
    options:
      - "Arithmetic speed, because the maths is so heavy"
      - "The tokeniser"
      - "Memory bandwidth, because all the weights must be read for every token"
      - "The temperature setting"
    answer: 2
    why: "Each step does little arithmetic per byte moved, so the chip waits on memory. That is why smaller weights, batching and speculative decoding help. The tempting answer, arithmetic, describes prefill better than decode."
go_deeper:
  - { title: "Lost in the Middle (Liu et al., 2023)", url: "https://arxiv.org/abs/2307.03172", why: "evidence that models use information in long inputs unevenly" }
  - { title: "LLM vs SLM: when to use large or small language models", url: "/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/", why: "when smaller, cheaper models are the right call" }
  - { title: "Token counter tool", url: "/tools/token-counter/", why: "measure your own prompts in tokens" }
  - { title: "Next lesson: Project: build and train a tiny GPT", url: "/learn/ai/project-tiny-gpt/" }
---
## The problem: a model that fits on paper but not in memory

A 70-billion-parameter model sounds fine until you ask where its numbers live. In 16-bit precision each parameter takes 2 bytes, so the weights alone take 140 GB. That is more than any single consumer GPU holds. Serving a model is mostly an exercise in memory arithmetic. This lesson gives you the sums.

## Two phases: prefill and decode

When you send a prompt, the model does two different jobs.

- **Prefill.** It processes all prompt tokens at once, in parallel. This is compute-heavy and fast per token. It determines the **time to first token**.
- **Decode.** It generates the answer one token at a time. Each step must read all the model's weights from memory to produce a single token. Little arithmetic, lots of data movement, so decode is limited by **memory bandwidth**. It determines **tokens per second**.

A rough upper bound: if the weights are 16 GB and the memory delivers 1 TB/s, each token needs at least 16 ms to read the weights, so at most about 62 tokens per second for one request. That figure is illustrative, not a benchmark, but the logic is real: halve the weight bytes and you roughly double the speed.

## The KV cache

During decode, each new token needs the keys and values of *all* earlier tokens (lesson 26). Because of the causal mask, earlier tokens never change, so we compute their keys and values once and keep them. That store is the **KV cache**.

Per token, the cache holds one key and one value vector per layer per KV head:

`bytes per token = 2 × layers × kv_heads × head_dim × bytes_per_value`

Take an illustrative 8B-class model: 32 layers, 8 KV heads, head size 128, 16-bit (2 bytes) values.

2 × 32 × 8 × 128 × 2 = **131,072 bytes = 128 KiB per token**.

| Context length | Cache for one sequence |
|---|---|
| 8,192 tokens | 1.0 GiB |
| 128,000 tokens | about 15.6 GiB |

Now the important part: this is *per sequence*. Sixteen users at 8,192 tokens each need 16 GiB of cache (about 17 GB), roughly the size of the 16 GB weights. At long context, cache is the main cost.

```python
def kv_cache_gib(layers, kv_heads, head_dim, tokens, bytes_per_value=2, batch=1):
    per_token = 2 * layers * kv_heads * head_dim * bytes_per_value
    return per_token * tokens * batch / 2**30

print(kv_cache_gib(32, 8, 128, 8192))               # 1.0
print(kv_cache_gib(32, 32, 128, 8192))              # 4.0  (full multi-head)
print(kv_cache_gib(32, 8, 128, 128_000))            # about 15.6
```

**Grouped-query attention (GQA)** shares each key/value head among several query heads. In our example, 32 query heads with 8 KV heads cut the cache to a quarter of full multi-head attention (1 GiB instead of 4 GiB). **Multi-head latent attention (MLA)**, introduced in DeepSeek-V2 and also used in V3, goes further by storing a compressed latent vector instead of full keys and values. DeepSeek's V4 models moved to other compressed-attention schemes for their one-million-token context, so this area is still changing.

## Quantisation

Weights are stored as numbers. Fewer bits per number means less memory and less to read per token.

| Precision | Bytes per parameter | 8B model | 70B model |
|---|---|---|---|
| 16-bit (fp16 or bf16) | 2 | 16 GB | 140 GB |
| 8-bit (int8) | 1 | 8 GB | 70 GB |
| 4-bit (int4) | 0.5 | 4 GB | 35 GB |

In practice a 4-bit file is a little larger than the table says because it stores scaling factors per block of weights. Quality loss at 8 bits is usually small, and at 4 bits is often modest with good methods, but it depends on the model and the method, so measure on your own task. Common formats include GGUF (used by llama.cpp and Ollama) for local use, and newer low-precision floating-point formats such as FP8 and FP4 on recent accelerators.

A 4-bit 7 to 8B model fits on an ordinary laptop. That is why this is the route to running models locally.

## Mixture of experts

In a dense model every parameter is used for every token. A **mixture-of-experts (MoE)** model replaces each MLP with many expert MLPs and a small *router* that picks a few experts per token. Total parameters are large, but **active parameters** per token are a fraction.

At the time of writing (December 2026), DeepSeek's V4-Pro model card lists an MoE with 1.6 trillion total parameters and 49 billion active per token (figures for later releases may differ slightly), and other frontier families also use MoE. Check the model card for current figures.

Compute per token follows active parameters, so MoE gives big-model quality at a mid-size model's compute. But all experts must still sit in memory, so MoE saves compute more than memory.

## Long context

At the time of writing (December 2026), context windows of around a million tokens are available from several frontier providers, so 128,000 tokens is now modest. Bigger windows do not mean the model uses all of them equally well. The "Lost in the Middle" study (Liu et al., 2023) found that models often use information at the start and end of a long input better than facts buried in the middle, and later models have improved but have not removed all such effects. Long context also costs more: more KV cache, and the attention n² term from lesson 26. Retrieving only what is relevant often beats pasting everything in.

## Making decode faster

- **Batching.** Serve many requests together, so one read of the weights produces a token for each of them.
- **Speculative decoding.** A small draft model guesses several tokens ahead, and the large model checks them all in one pass. Accepted guesses are free. The final output has the same distribution as the large model alone.
- **Prompt caching** (a provider feature): reuse the KV cache for an unchanged prompt prefix.

<details markdown="1">
<summary>Predict first, then reveal: does a 4-bit 7B model fit in 8 GB?</summary>

The weights take about 7 billion × 0.5 bytes = 3.5 GB, a little more with scaling factors, say 4 GB. A 4,096-token cache for a 7B-class model with GQA is about 0.5 GiB. Together about 4.5 GB, so yes, with room for the operating system and runtime. The same model in 16-bit would be about 14 GB for weights alone and would not fit.

</details>

## Where this leads

You now know every part of a GPT-style model and what it costs to run. Time to build one. In the project you will write a small transformer in PyTorch, train it on Shakespeare, and watch it learn to write.
