---
last_modified_at: 2026-12-24
title: "Pretraining, data and scaling laws"
description: "How base models are pretrained on web-scale text, why compute is roughly 6 times parameters times tokens, and what the Kaplan and Chinchilla scaling laws say."
track: ai
level: 5
order: 29
minutes: 10
outcome: "By the end you can estimate training compute from model size and token count, apply the Chinchilla rule of thumb, and explain why small models are deliberately over-trained."
prereq: "Lesson 21 (next-token prediction), lesson 27 (parameters) and lesson 15 (training loop)."
terms:
  - { t: "Pretraining", d: "The first, largest training stage, where a model learns to predict the next token on a huge text corpus. The result is a base model." }
  - { t: "FLOPs", d: "Floating-point operations, a count of arithmetic work. Training compute is quoted in total FLOPs." }
  - { t: "Scaling law", d: "An empirical relationship showing that loss falls smoothly and predictably as parameters, data or compute increase." }
  - { t: "Compute-optimal", d: "The split of a fixed compute budget between model size and training tokens that gives the lowest loss." }
  - { t: "Data mixture", d: "The proportions of different sources (web, books, code, maths) that make up the training data." }
mistake: "Treating the Chinchilla ratio of about 20 tokens per parameter as the right amount of data for every model. It minimises training cost for a given loss, not total cost once you count serving the model millions of times."
try_it:
  - "Run the compute calculator below and check the three FLOPs figures."
  - "Compute the compute-optimal token count for a 1 billion parameter model using the 20-to-1 rule."
  - "Divide the training FLOPs of an 8B model on 15T tokens by a laptop's roughly 1 TFLOP per second. Convert to years."
  - "Find the model card of an open model. Record its parameter count and training tokens, and compute its tokens per parameter."
  - "Write three reasons why raw web text must be filtered before training."
quiz:
  - q: "Roughly how much compute does training a dense transformer need?"
    options:
      - "About 6 × parameters × training tokens FLOPs"
      - "About the number of parameters, in FLOPs"
      - "About the number of tokens squared"
      - "It cannot be estimated in advance"
    answer: 0
    why: "Each token needs about 2 FLOPs per parameter forward and about 4 on the backward pass, so 6 in total. Compute is predictable, which is what makes planning and scaling laws possible."
  - q: "What was the main finding of the Chinchilla paper (2022)?"
    options:
      - "Bigger models always win, whatever the data"
      - "Data does not matter, only parameters"
      - "Training should stop after one epoch"
      - "Models of the time were too large for their data, and parameters and tokens should grow together, at roughly 20 tokens per parameter"
    answer: 3
    why: "Earlier large models were undertrained: a smaller model trained on more tokens matched or beat a much larger one at similar cost. The tempting answer 'bigger always wins' is exactly what Chinchilla corrected."
  - q: "Why would a lab train a small model on far more than 20 tokens per parameter?"
    options:
      - "It is a mistake caused by a lack of data"
      - "A smaller model that has seen more data is cheaper to serve, and serving cost can exceed training cost"
      - "Chinchilla's law was proven wrong in every respect"
      - "Over-training makes the model larger"
    answer: 1
    why: "The compute-optimal point ignores inference. If a model will answer billions of requests, paying extra at training time for a smaller, equally capable model is a good trade."
  - q: "Which statement about scaling laws is most accurate?"
    options:
      - "They are empirical trends for loss under fixed conditions, useful for planning but not guaranteed to continue or to predict specific skills"
      - "They are guarantees that every added dollar improves every ability"
      - "They apply only to images"
      - "They prove that intelligence is just compute"
    answer: 0
    why: "Scaling laws are fitted curves, not natural laws. They predict loss well within the studied range. How loss translates into specific abilities, and how far the trend runs, is debated."
go_deeper:
  - { title: "Training Compute-Optimal Large Language Models (Chinchilla, 2022)", url: "https://arxiv.org/abs/2203.15556", why: "the paper behind the 20 tokens per parameter rule of thumb" }
  - { title: "Stanford CS336: Language Modeling from Scratch", url: "https://cs336.stanford.edu", why: "a full course covering data, scaling and training at scale" }
  - { title: "LLM vs SLM: when to use large or small language models", url: "/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/", why: "the cost side of the small-model choice" }
  - { title: "Next lesson: Inside inference: KV cache, quantisation, mixture of experts and long context", url: "/learn/ai/inference-efficiency/" }
---
## The problem: where does the knowledge come from?

A chat model can explain tax law, write Python and translate Hindi. Nobody wrote those abilities in. They emerged from one training task: **predict the next token**, repeated over a vast amount of text. This stage is **pretraining**, and it produces a *base model*, a text continuer that knows a great deal but does not yet follow instructions (that comes in level 6).

Pretraining is where most of the money and electricity go, so it is also where we have the clearest rules for planning.

## What goes in: data

Raw web text is messy. A pretraining pipeline typically does the following.

- **Collect.** Crawls of web pages, plus books, code repositories, scientific papers, forums and licensed data.
- **Filter.** Drop spam, boilerplate, non-text, unsafe content and low-quality pages. Quality classifiers, often small models trained to recognise "good" text, score pages.
- **Deduplicate.** Repeated text wastes compute and increases memorisation of those passages.
- **Mix.** Choose the proportions. Labs commonly upweight code and mathematics because they appear to help reasoning more than their share of the web would suggest.
- **Tokenise** (lesson 25) and pack into long sequences.

**Synthetic data**, text written by existing models and then filtered, is now a regular part of the mix, particularly for maths, code and reasoning. The exact recipes of frontier labs are mostly unpublished, so treat any specific mixture claim with caution unless it comes from the lab's own paper.

Quality matters as much as quantity. Cleaner data often beats more data.

## What comes out: compute you can predict

Training a dense transformer with N parameters on D tokens costs about

**compute ≈ 6 · N · D FLOPs**

Per token, the forward pass costs about 2 FLOPs per parameter (one multiply, one add) and the backward pass about twice that, giving 6.

```python
def train_flops(params, tokens):
    return 6 * params * tokens

print(f"{train_flops(124e6, 10e9):.2e}")   # a 124M model, 10B tokens
print(f"{train_flops(70e9, 1.4e12):.2e}")  # Chinchilla: 70B params, 1.4T tokens
print(f"{train_flops(8e9, 15e12):.2e}")    # 8B params, 15T tokens
```

The three results are about 7.4e18, 5.9e23 and 7.2e23. The last is huge. A laptop that sustains about 10¹² FLOPs per second would need 7.2e23 / 1e12 ≈ 7.2e11 seconds, roughly **22,800 years**. That is why frontier training uses tens of thousands of accelerators for weeks or months.

## Scaling laws

In 2020, Kaplan and colleagues at OpenAI showed that language-model loss falls as a smooth power law as you increase parameters, data or compute, with no sign of a plateau across the range they tested. Loss kept dropping predictably, so you can train small models, fit a curve, and forecast a big one.

In 2022, the **Chinchilla** paper (Hoffmann et al., DeepMind) re-ran the analysis more carefully and reached a different split. For a fixed compute budget, parameters and tokens should grow *together*, at roughly **20 tokens per parameter**. Models of the time, trained on relatively few tokens, were too large for their data. Their 70-billion-parameter model on 1.4 trillion tokens beat a 280-billion-parameter model that had used far fewer tokens, for about the same compute.

Check the rule: 20 × 70B = 1.4T tokens, exactly Chinchilla's own setup.

## Why small models are over-trained on purpose

The Chinchilla optimum minimises the cost of *training* for a given loss. But a model is trained once and served billions of times. A smaller model is cheaper to run every time.

So labs now deliberately train smaller models on far more data than 20 tokens per parameter. At the time of writing (December 2026), a well-known example from earlier in the cycle is Meta's Llama 3 8B, trained on roughly 15 trillion tokens. The compute-optimal count for 8B is 20 × 8B = 160 billion tokens, so that is about 94 times more. It costs more to train and less to serve. The Chinchilla law is a guide to a particular objective, not a ceiling on useful data.

## Training does not stop at one run

Besides the main run, labs often add **mid-training** (also called annealing): a final stretch on higher-quality data, longer sequences, or heavy maths and code, usually with a decaying learning rate. After that comes post-training (level 6).

## A second axis of scaling

Since 2024, a second lever has become central: spending compute *when answering*, with models that think at length before replying, trained with reinforcement learning (lesson 34). It means capability can grow with training compute, with RL compute, and with test-time compute. At the time of writing (December 2026), whether returns from pretraining alone are diminishing is openly contested, with credible researchers on both sides. A safe summary: loss still improves with scale in the published results, the cost of each step grows fast, and labs now spend on several axes at once.

<details markdown="1">
<summary>Predict first, then reveal: a 1B model, how many tokens?</summary>

Compute-optimal by the rule of thumb: 20 × 1 billion = 20 billion tokens. Compute: 6 × 1e9 × 20e9 = 1.2e20 FLOPs. If you over-train it ten times for cheaper serving, that is 200 billion tokens and 1.2e21 FLOPs.

</details>

<details markdown="1">
<summary>Maths detail: why 6?</summary>

For one weight in a matrix multiply, the forward pass does one multiply and one add per token: 2 FLOPs. The backward pass computes a gradient with respect to the input and one with respect to the weight, each the same size as the forward pass: another 4 FLOPs. Total 6 per parameter per token. This ignores attention's n² term and other small costs, which matter more at long context.

</details>

## Where this leads

A trained model is a file of numbers. Running it for millions of users is its own engineering problem, with its own memory arithmetic. Next: the KV cache, quantisation, mixture of experts and long context.
