---
last_modified_at: 2026-12-24
title: "Decoding: temperature, top-k and top-p"
description: "How a language model turns logits into the next token: greedy decoding, temperature, top-k and top-p, with the softmax maths worked at three temperatures."
track: ai
level: 5
order: 28
minutes: 8
outcome: "By the end you can compute the effect of temperature on a set of logits, apply top-k and top-p by hand, and choose settings for a task."
prereq: "Lesson 5 (softmax) and lesson 21 (generation as repeated sampling)."
terms:
  - { t: "Decoding", d: "The procedure that picks the next token from the model's probability distribution, repeated until the output is finished." }
  - { t: "Greedy decoding", d: "Always choosing the single most probable token." }
  - { t: "Temperature", d: "A number that divides the logits before softmax. Below 1 sharpens the distribution, above 1 flattens it." }
  - { t: "Top-k", d: "Keep only the k most probable tokens, renormalise, then sample." }
  - { t: "Top-p (nucleus) sampling", d: "Keep the smallest set of tokens whose probabilities add up to at least p, renormalise, then sample." }
mistake: "Believing temperature 0 makes a model correct or perfectly repeatable. It makes the choice of token deterministic in principle, but the model can still be confidently wrong, and real systems can still vary slightly because of numerical effects."
try_it:
  - "Run the code below and read the three rows for T = 0.5, 1 and 2."
  - "Add a fourth logit of 1.5 and predict whether the top probability rises or falls before you run it."
  - "Use /tools/how-ai-answers/ to see how probabilities over next tokens look for a real prompt."
  - "Pick a task for each: generating unit-test names, writing a poem, extracting a date from text. Choose a temperature for each and justify it."
  - "Write down what top-p 0.9 does when the model is very sure (one token at 0.97) and when it is unsure."
quiz:
  - q: "You lower the temperature from 1.0 to 0.5. What happens to the probability of the most likely token?"
    options:
      - "It decreases, because the model is less sure"
      - "It stays the same, because only the order matters"
      - "It increases, because dividing logits by a number below 1 widens the gaps before softmax"
      - "It becomes exactly 1"
    answer: 2
    why: "Dividing by 0.5 doubles the gaps between logits, so the top token takes a larger share. It approaches 1 only as temperature approaches 0, not at 0.5."
  - q: "What is the difference between top-k and top-p?"
    options:
      - "Top-k keeps a fixed number of tokens, top-p keeps a variable number whose probabilities reach a threshold"
      - "Top-k is for images and top-p is for text"
      - "Top-p always keeps fewer tokens than top-k"
      - "There is no difference"
    answer: 0
    why: "When the model is very sure, top-p may keep one token, and when it is unsure it keeps many. Top-k always keeps k, even if the tail is junk."
  - q: "A team sets temperature to 0 and assumes the answers are now factually reliable. What is wrong?"
    options:
      - "Temperature 0 is not allowed"
      - "Nothing, this is correct"
      - "Temperature 0 only reduces randomness. The most probable continuation can still be false"
      - "Temperature 0 makes the model forget its training"
    answer: 2
    why: "Sampling noise and factual accuracy are separate things. A model can be consistently and confidently wrong. Use grounding and evaluation for reliability."
  - q: "Which setting is the best starting point for extracting a date from a document into a fixed format?"
    options:
      - "High temperature, for creativity"
      - "Top-k of 1000"
      - "Low temperature, with the output format constrained or validated"
      - "It makes no difference to any task"
    answer: 2
    why: "Extraction wants the most likely, consistent answer, ideally checked by a schema. High temperature adds variety you do not want here."
go_deeper:
  - { title: "How AI answers: the next-token tool", url: "/tools/how-ai-answers/", why: "see the probabilities behind a real answer" }
  - { title: "Next lesson: Pretraining, data and scaling laws", url: "/learn/ai/pretraining-and-scaling-laws/" }
---
## The problem: the model gives you a list, not an answer

At the end of the last lesson the model produced **logits**, one score per vocabulary token. After softmax these are probabilities. But a text answer needs one token, then the next, then the next. The rule for choosing is called **decoding**, and it decides whether the output is steady and precise or varied and surprising.

## Greedy: always take the top

The simplest rule is to pick the highest-probability token each time. It is fast and repeatable, but it has two problems. It can get stuck in dull loops ("the the the" style repetition, or repeating a phrase), and the best token at each step does not always make the best sentence overall. Greedy is a good baseline, and a bad creative writer.

## Temperature: sharpen or flatten

Before softmax, divide the logits by a temperature T:

`p = softmax(logits / T)`

Take logits [2, 1, 0]. Here is what T does:

| Temperature | p(token 1) | p(token 2) | p(token 3) |
|---|---|---|---|
| 0.5 | 0.867 | 0.117 | 0.016 |
| 1.0 | 0.665 | 0.245 | 0.090 |
| 2.0 | 0.506 | 0.307 | 0.186 |

At T = 0.5 the top token takes nearly 87% of the probability. At T = 2 the three are far closer. As T approaches 0 the distribution becomes a spike on the top token, which is the same as greedy. As T grows very large it becomes uniform, which means random tokens.

The ranking never changes. Temperature only changes how much the gaps matter.

```python
import numpy as np

def softmax(z):
    e = np.exp(z - z.max())
    return e / e.sum()

logits = np.array([2.0, 1.0, 0.0])
for T in (0.5, 1.0, 2.0):
    print(T, softmax(logits / T).round(3))
```

## Top-k and top-p: cut off the tail

A language model's distribution has a long tail of nonsense tokens, each with a tiny probability. Add up thousands of tiny chances and the sample sometimes lands in the tail. Two filters fix that.

**Top-k.** Keep the k most probable tokens, set the rest to zero, renormalise, sample. With k = 2 on [0.665, 0.245, 0.090] we keep the first two and renormalise: 0.665 / 0.910 = 0.731 and 0.245 / 0.910 = 0.269.

**Top-p** (nucleus sampling, Holtzman et al., 2019). Sort by probability and keep the *smallest* set whose cumulative probability reaches p. With p = 0.9 on the same numbers the running totals are 0.665, 0.910, 1.000. The first two reach 0.9, so we keep two and get the same 0.731 and 0.269.

The difference shows up elsewhere. If the model is very sure, with one token at 0.97, top-p 0.9 keeps just that token. If it is unsure and the mass is spread across fifty tokens, top-p keeps many. Top-k would keep exactly k in both cases. That adaptivity is why top-p is a popular default.

```python
def top_p(probs, p):
    order = np.argsort(probs)[::-1]
    keep = np.cumsum(probs[order]) - probs[order] < p
    out = np.zeros_like(probs)
    out[order[keep]] = probs[order[keep]]
    return out / out.sum()

probs = softmax(logits)
print(top_p(probs, 0.9).round(3))
rng = np.random.default_rng(0)
print(rng.choice(len(probs), p=top_p(probs, 0.9)))
```

Many providers combine these controls, and some expose only some of them. Check the documentation for the model you use, since the available parameters change between models and versions.

## Practical settings

| Task | Lean towards | Why |
|---|---|---|
| Extraction, classification, code | Low temperature | You want the most likely, consistent answer |
| Brainstorming, fiction | Higher temperature, top-p below 1 | Variety, with the junk tail cut |
| Anything checked by a program | Low temperature plus a schema | See below |

**Temperature 0 is not "correct".** It removes sampling noise. It does not add facts. A model can be consistently wrong, and floating-point effects in large batched systems can still cause small differences between runs.

**Repetition.** Models sometimes loop. Repetition or frequency penalties (where offered) lower the scores of tokens already used.

## Two ideas to preview

- **Constrained decoding.** For JSON or a fixed grammar, the system can zero out any token that would break the format at each step, so the output always parses. You will meet this in the tool-calling lesson.
- **Speculative decoding.** A small, fast model drafts several tokens and the large model checks them in one pass, keeping those it agrees with. The output has the same distribution as the large model alone, but arrives faster. More in lesson 30.

<details markdown="1">
<summary>Predict first, then reveal: add a fourth token</summary>

Add a fourth logit of 1.5 to [2, 1, 0], so the logits are [2, 1, 0, 1.5], at T = 1. Does the top token's probability go up or down? It goes down. More competition means the same softmax splits among more candidates, and the new token takes a share. The raw exponentials are 7.39, 2.72, 1.00 and 4.48, total 15.59, so the top token drops from 0.665 to about 0.474.

</details>

## Where this leads

Decoding picks tokens from a distribution that the model already learned. Where did the distribution come from? From months of training on an enormous amount of text. Next: what pretraining is, what it costs, and the scaling laws that guide it.
