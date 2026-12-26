---
last_modified_at: 2026-12-24
title: "Reasoning models: reinforcement learning and test-time compute"
seo_title: "Reasoning models: RL and test-time compute"
description: "How models learn to think before answering: chain of thought, reinforcement learning with verifiable rewards, GRPO and spending more compute at inference time."
track: ai
level: 6
order: 34
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can explain how reasoning models are trained with verifiable rewards, compute a GRPO-style advantage by hand, and reason about the cost of thinking tokens."
prereq: "Lesson 33 on preference tuning, and lesson 29's idea of a second scaling axis."
terms:
  - { t: "Chain of thought", d: "Intermediate reasoning steps written out before the final answer." }
  - { t: "Verifiable reward", d: "A reward computed by a program, such as 'the unit tests pass' or 'the final number equals the known answer', with no human or reward model in the loop." }
  - { t: "GRPO", d: "Group relative policy optimisation: sample several answers per prompt and reward each one relative to the group average." }
  - { t: "Test-time compute", d: "Computation spent at inference time, for example by generating a long reasoning trace, to get a better answer." }
  - { t: "Reasoning tokens", d: "The tokens a model generates while thinking. Providers typically bill them as output tokens." }
mistake: "Using a reasoning model with a high effort setting for every request. Easy tasks gain nothing from long thinking, and you pay for every thinking token, in money and in latency."
try_it:
  - "Pick a multi-step word problem and ask a model to answer it with 'Give only the final number', then again with 'Think step by step'. Compare."
  - "Run the GRPO advantage snippet below and change the rewards to [1, 1, 1, 0]. Who gets credit?"
  - "Write down three tasks where a program could check the answer (verifiable) and three where it could not."
  - "Look at your provider's documentation for the current way to set thinking or effort level. Note the name of the setting and its levels."
  - "Send the same hard question at the lowest and highest effort. Record the answer quality, the latency and the output token count."
  - "Work out the cost ratio for your own numbers using the arithmetic in the cost section."
quiz:
  - q: "Why do maths and coding work well for reinforcement learning with verifiable rewards?"
    options:
      - "They are the only tasks language models can learn"
      - "They need no pretraining"
      - "A program can check the answer automatically, so the reward is cheap, objective and hard to flatter"
      - "Humans enjoy rating them"
    answer: 2
    why: "A unit test or an answer check gives a clean signal at scale without raters. The tempting 'only tasks' option is wrong: reasoning transfers imperfectly to other domains, but models learn plenty besides maths and code."
  - q: "Four sampled answers to one prompt all get reward 0 (all wrong). In GRPO, what advantage does each get?"
    options:
      - "Large and positive"
      - "Large and negative"
      - "Undefined, and training crashes"
      - "Zero, so that prompt gives no learning signal"
    answer: 3
    why: "Advantage is reward minus the group average, so identical rewards give zero. This is why training prompts must be neither impossible nor trivial. Implementations add a tiny constant to avoid dividing by zero, so it does not crash."
  - q: "A reasoning model shows a chain of thought. Which statement is the safest?"
    options:
      - "It is a faithful transcript of how the answer was computed"
      - "It is always shorter than the final answer"
      - "It is only decoration and has no effect on the answer"
      - "It often helps accuracy, but it is not guaranteed to reflect the real cause of the answer"
    answer: 3
    why: "Writing out steps gives the model room to compute, so it helps. But studies have found that the stated reasoning can omit or misstate what actually influenced the answer, so do not treat it as an audit trail."
  - q: "Which is the best description of 'test-time compute' as a scaling axis?"
    options:
      - "Spending more inference compute on a problem can raise accuracy, separately from making the model bigger"
      - "Training the model for longer on the test set"
      - "Running the model on faster chips"
      - "Reducing the context window"
    answer: 0
    why: "Longer reasoning traces or more samples trade tokens for accuracy at inference time, a second axis alongside pretraining scale. Training on the test set is leakage, not scaling."
go_deeper:
  - { title: "DeepSeek-R1: Incentivizing reasoning capability in LLMs via reinforcement learning (2025)", url: "https://arxiv.org/abs/2501.12948", why: "an open recipe: verifiable rewards and GRPO" }
  - { title: "Pretraining, data and scaling laws", url: "/learn/ai/pretraining-and-scaling-laws/", why: "the first scaling axis that this lesson adds to" }
  - { title: "Next lesson: Prompting and context engineering", url: "/learn/ai/prompting-and-context-engineering/" }
---
## The problem: some questions need working out

What is 17 × 24? You probably do not "just know". You compute 17 × 20 = 340, then 17 × 4 = 68, then add: 408. A language model that must produce the answer in its very first token gets one forward pass of a fixed depth to do all of that. Let it write the steps first and each step becomes input to the next, so the model effectively gets more computation per question.

## From prompting trick to training target

In 2022, researchers showed that adding worked examples (Wei et al.) or just the phrase "Let's think step by step" (Kojima et al.) made large models much better on multi-step problems. That is **chain-of-thought prompting**.

The next idea: instead of asking nicely, train the model to think. You need a reward that says whether the thinking led to a good answer. Preference data is poor for this because raters cannot cheaply check a long proof. But some tasks have answers a program can check:

| Task | Verifiable reward |
|---|---|
| Maths problem | Final answer equals the known answer |
| Code generation | Unit tests pass |
| Format following | Output parses against a schema |
| Logic puzzle | Solution satisfies the constraints |

This is **reinforcement learning with verifiable rewards**. Sample many attempts, reward the ones that are right, and make those more likely. Nobody tells the model how to reason. Over many steps, behaviours such as checking its work, trying another approach and backtracking tend to appear, because they lead to more correct answers.

## GRPO in plain words

DeepSeek-R1 (January 2025) made this recipe public in detail, using an algorithm called **GRPO** (group relative policy optimisation, introduced in the earlier DeepSeekMath work). The idea:

1. For one prompt, sample a group of answers (say 4).
2. Score each with the verifiable reward.
3. Compare each answer with the group average. Better than average: push its tokens up. Worse: push them down.

Normalising by the group removes the need for a separate model to estimate how hard the prompt was.

```python
import numpy as np

def advantages(rewards):
    r = np.array(rewards, dtype=float)
    return (r - r.mean()) / (r.std() + 1e-8)

print(advantages([1, 0, 0, 1]))  # [ 1. -1. -1.  1.]   half right: symmetric
print(advantages([1, 0, 0, 0]))  # [ 1.73 -0.58 -0.58 -0.58]  rare success: big bonus
print(advantages([0, 0, 0, 0]))  # [0. 0. 0. 0.]       nothing to learn from
```

Two things to notice. A rare success earns a large bonus, which is how the model learns from difficult prompts. And if every sample is wrong (or every sample is right) there is no signal, so training prompts need a spread of difficulty.

## Test-time compute: a second scaling axis

Lesson 29 described scaling with parameters, data and training compute. Reasoning models add another dial: **test-time compute**. Letting the model produce a longer reasoning trace, or sample several answers and pick the best, converts inference tokens into accuracy, at least up to a point. The practical consequence is that "which model" is no longer the only choice. You also choose how long it thinks.

<details markdown="1">
<summary>Predict first, then reveal: should every request use maximum thinking?</summary>

No. Long thinking helps on hard multi-step problems: maths, planning, debugging, tricky analysis. For lookup, rewriting, classification or friendly chat it mostly adds delay and cost, and can sometimes make answers worse by overthinking. Match effort to difficulty, and measure on your own tasks (lesson 44).

</details>

## What you control in an API

At the time of writing (December 2026), major providers expose a setting for how much a reasoning-capable model thinks, usually described as an effort or thinking level, and some models decide for themselves how much to think. The names, levels and defaults change from release to release, and some older mechanisms have been changed or deprecated on newer models. So treat the parameter as something to look up in your provider's current documentation, not something to memorise. For example, Anthropic's current approach is adaptive thinking, where you set `thinking` to `{"type": "adaptive"}` and steer it with an effort level (`low` to `max`) rather than a fixed token budget; OpenAI's reasoning models take a reasoning-effort setting. The concept is stable: a dial from "answer quickly" to "think hard".

## The cost of thinking

Reasoning tokens are generated tokens, and providers typically bill them at the output rate even when you cannot see them all. Output is usually priced above input (lesson 45).

A request whose visible answer is 500 tokens, preceded by 6,000 thinking tokens, produces 6,500 output tokens. That is 6,500 / 500 = 13 times what the visible answer alone would cost, plus the time to generate them, since decoding is sequential (lesson 30). Worth it for a hard bug. Wasteful for "convert this date to ISO format".

## Can you trust the reasoning text?

The visible reasoning is a useful clue and often reads like an explanation, but it is itself generated text. Studies from 2025 found cases where a model's written reasoning left out a hint that had actually changed its answer, or gave a tidy justification for an answer reached otherwise. So use it for debugging and monitoring, not as proof of why the model answered as it did. Providers also differ in whether they show the raw trace or a summary of it.

## Limits

- Verifiable rewards cover only part of what we want. Open-ended writing, taste and judgement have no unit test.
- Reasoning ability is uneven. Models can be superb on competition maths and still miss something a child finds obvious.
- Longer thinking is not free: more tokens, more latency, more chances to wander.

## The bridge

You now have the full post-training picture: SFT for format, preference tuning for taste, and reinforcement learning for verifiable skills. The rest of this level is about steering a finished model. The cheapest lever is the words you give it, so we start with prompting and the wider craft of managing everything in its context.
