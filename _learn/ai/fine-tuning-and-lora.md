---
last_modified_at: 2026-12-24
title: "Prompt, retrieve or fine-tune? LoRA and when to train"
seo_title: "Prompt, retrieve or fine-tune? LoRA and when to train"
description: "A decision ladder for prompting, retrieval and fine-tuning, plus how LoRA and QLoRA train a tiny fraction of the weights, with the parameter and memory maths."
track: ai
level: 6
order: 37
minutes: 10
outcome: "By the end you can choose between prompting, RAG and fine-tuning for a given problem, and calculate how many parameters a LoRA adapter trains compared with full fine-tuning."
prereq: "Lessons 32 and 36, and the parameter and memory arithmetic from lesson 4."
terms:
  - { t: "Fine-tuning", d: "Continuing to train a pretrained model's weights on your own examples to change its behaviour." }
  - { t: "LoRA", d: "Low-rank adaptation: freeze the original weights and train two small matrices whose product is added to a weight matrix." }
  - { t: "Rank (r)", d: "The inner size of the two LoRA matrices. Smaller means fewer trainable parameters." }
  - { t: "QLoRA", d: "LoRA on top of a base model stored in 4-bit precision, so large models fit on a single modest GPU." }
  - { t: "Adapter", d: "The small set of trained LoRA weights, saved separately from the base model." }
mistake: "Fine-tuning to teach the model facts. The model learns the style of answering, not a reliable store of knowledge. Put changing facts in retrieval, and use fine-tuning for behaviour."
try_it:
  - "Write down a problem you want an AI to solve and the one thing it currently gets wrong."
  - "Classify that failure on the ladder below: missing instruction, missing knowledge, or missing skill and consistency."
  - "Run the LoRA parameter-count code and change `r` to 4 and 64. How do the savings change?"
  - "Calculate the full fine-tuning memory for a 3B model using 16 bytes per parameter, and compare with the 4-bit weights alone."
  - "Draft 20 input and output examples for a narrow task and have a colleague check them for consistency."
  - "Define the metric and a held-out test set before any training, then record the score of the untuned model."
quiz:
  - q: "Your assistant gives wrong answers about last week's price list. What is the right first fix?"
    options:
      - "Retrieve the current price list at question time"
      - "Fine-tune on the new price list"
      - "Make the model larger"
      - "Lower the temperature to 0"
    answer: 0
    why: "Changing facts belong in retrieval, where editing a document updates the answer immediately. Fine-tuning would bake in a snapshot and still hallucinate details. Temperature controls randomness, not knowledge."
  - q: "A 4096 x 4096 weight matrix is adapted with LoRA at rank 8. How many parameters does the adapter train for that matrix?"
    options:
      - "65,536"
      - "16,777,216"
      - "8,192"
      - "32,768"
    answer: 0
    why: "Two matrices: B is 4096 x 8 and A is 8 x 4096, so 2 x 4096 x 8 = 65,536. The 16.8 million figure is the original matrix, which stays frozen."
  - q: "Which task is fine-tuning best suited to?"
    options:
      - "Making a small model reliably produce your exact JSON format and tone for a narrow task"
      - "Teaching the model the contents of a 500-page manual"
      - "Giving the model today's news"
      - "Removing the need for evaluation"
    answer: 0
    why: "Fine-tuning is strong for format, style, narrow skills and compressing a task into a cheaper model. It is poor at adding large, changing bodies of facts, and it never removes the need to evaluate."
  - q: "What is the main reason QLoRA is popular?"
    options:
      - "It trains faster than any other method on every task"
      - "It adds new knowledge more reliably"
      - "It stores the frozen base model in 4-bit precision, so big models can be fine-tuned on much less memory"
      - "It avoids the need for training data"
    answer: 2
    why: "Quantising the frozen base weights shrinks the dominant memory cost, while the small adapters are trained in higher precision. It does not need less data, does not improve knowledge and is not always faster."
go_deeper:
  - { title: "LoRA: Low-Rank Adaptation of Large Language Models (2021)", url: "https://arxiv.org/abs/2106.09685", why: "the original paper" }
  - { title: "QLoRA: Efficient Finetuning of Quantized LLMs (2023)", url: "https://arxiv.org/abs/2305.14314", why: "4-bit base weights plus adapters" }
  - { title: "LLM vs SLM: when to use large or small language models", url: "/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/", why: "when a tuned small model is the right call" }
  - { title: "Next lesson: Project: build a RAG assistant over your own documents", url: "/learn/ai/project-rag-assistant/" }
---
## The problem: three tools, one hammer

A team's assistant keeps answering in the wrong tone, quoting out-of-date policy, and sometimes returning broken JSON. Someone says "we should fine-tune it". But those are three different problems, and fine-tuning is the right tool for only one of them.

## The decision ladder

Start at the top and move down only when the step above has been tried and measured.

| Step | Use it when | Cost to change | Fixes |
|---|---|---|---|
| 1. Prompt | The model is capable but lacks clear instructions or examples | Minutes | Tone, format, task framing |
| 2. Retrieve (RAG) | The model lacks knowledge that is private, large or changing | Hours to days | Facts, freshness, citations |
| 3. Fine-tune | The model lacks a consistent behaviour or skill, and prompts cannot fix it | Days, plus data work | Format, style, narrow skills, cheaper model |

Fine-tuning is **good for**:

- **Format and style.** Always emitting your schema, your house tone.
- **Narrow skills.** Classifying tickets into your 40 labels, extracting fields from your invoices.
- **Distillation.** Training a small, cheap model to imitate a larger one on one task (see the LLM vs SLM post).
- **Shortening prompts.** Behaviour baked into weights no longer needs long instructions every call.

It is **bad for** adding facts. Pretraining stored most of what the model knows across billions of parameters; a few thousand fine-tuning examples will not reliably add a handbook, and the model may learn to sound sure while inventing detail (lesson 32). It also makes updating slow: every change means retraining and re-evaluating.

Often the answer combines them: RAG for facts, a light fine-tune for the answer format.

## What fine-tuning changes

Full fine-tuning updates every weight. That is expensive in memory. A common rule of thumb for mixed-precision training with the Adam optimiser is about 16 bytes per parameter: 2 for the weights, 2 for the gradients, and about 12 for optimiser state and a full-precision copy of the weights.

For a 7 billion parameter model: 7 × 10⁹ × 16 bytes = 112 GB, before counting activations. That does not fit on a free Colab GPU, or on most single GPUs.

## LoRA: train a small correction

**Low-rank adaptation** (LoRA, Hu et al., 2021) rests on an observation: the change you need to make to a weight matrix during fine-tuning is often well approximated by a low-rank matrix. So freeze the original weight matrix `W` (size d × d) and learn the change as a product of two thin matrices:

`W' = W + (alpha / r) × B A`, where `B` is d × r and `A` is r × d.

`r` is the rank, small (for example 8 or 16). `alpha` is a scaling constant. `B` starts at zero, so at the start `W'` equals `W` and training begins exactly from the pretrained model.

### The numbers

For a 4096 × 4096 matrix at rank 8:

```python
import numpy as np

d, r = 4096, 8
full = d * d
lora = d * r + r * d
print(full)                    # 16777216  (16.8 million)
print(lora)                    # 65536
print(full // lora)            # 256 times fewer trainable parameters
print(round(100 * lora / full, 2))   # 0.39 per cent

# The mechanics on a tiny matrix: with B = 0 the output is unchanged.
rng = np.random.default_rng(0)
W = rng.normal(size=(6, 6))
B = np.zeros((6, 2))
A = rng.normal(size=(2, 6))
x = rng.normal(size=6)
print(np.allclose(W @ x, (W + B @ A) @ x))   # True
```

If you adapt four such matrices (for example the attention projections) in each of 32 layers at rank 8, that is 32 × 4 × 65,536 = 8,388,608 parameters, roughly 8.4 million, about 0.12 per cent of a 7 billion parameter model. Real models differ in matrix shapes (grouped-query attention makes some projections smaller), so treat this as an order of magnitude.

<details markdown="1">
<summary>Predict first, then reveal: you double the rank from 8 to 16. What happens to the adapter size?</summary>

It doubles, from 65,536 to 131,072 parameters for this matrix, because the count is 2 × d × r. Capacity rises with it, but the sweet spot depends on the task. Narrow behaviour changes often work at low rank. A harder shift, such as a new language, may need more. Try a small rank first and increase only if validation results demand it.

</details>

Why it is attractive:

- **Memory.** Gradients and optimiser state exist only for the adapter, so training needs a fraction of full fine-tuning memory.
- **Storage.** An adapter is megabytes, not gigabytes. You can keep one per customer or task and swap them over one shared base model.
- **Speed at inference.** You can merge `B A` into `W` after training, so there is no extra latency, or keep adapters separate for flexibility.
- **Less forgetting.** The original weights are untouched.

## QLoRA

The frozen base model is still the biggest memory item. **QLoRA** (Dettmers et al., 2023) stores that frozen base in 4-bit precision and trains LoRA adapters on top, in higher precision. A 7 billion parameter model's weights drop from 7 × 10⁹ × 2 bytes = 14 GB in 16-bit to about 7 × 10⁹ × 0.5 bytes = 3.5 GB in 4-bit, which is how the QLoRA paper fine-tuned very large models on a single GPU. Expect a small quality cost from quantising, and always compare against the unquantised baseline on your task if you can.

## Data quality beats quantity

Fine-tuning copies what it is shown. Fifty clean, consistent examples of the behaviour you want can beat five thousand sloppy ones. Contradictory examples teach inconsistency. Examples written by a stronger model inherit its mistakes. Review a sample by hand, deduplicate, and keep a test set the model never trains on.

## Evaluate before and after

Before touching a GPU:

1. Write the metric (exact match, schema validity, rubric score).
2. Build a held-out test set of real examples.
3. Score the untuned model with your best prompt, and with RAG if relevant. That is your baseline.
4. Fine-tune, then score again on the same set.

If the tuned model does not clearly beat the baseline, you have saved yourself a maintenance burden. Check also that it did not get worse at things you did not train, which is a known risk after any fine-tune. Lesson 44 covers evaluation in depth.

## The bridge

You now have the full set of levers: prompts, retrieval and fine-tuning. The best way to feel the difference is to build one. The project that closes this level is a small RAG assistant that runs entirely on your machine, with a golden set to measure whether retrieval actually works.
