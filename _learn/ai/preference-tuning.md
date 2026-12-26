---
last_modified_at: 2026-12-24
title: "Learning from preferences: RLHF, DPO and constitutional AI"
seo_title: "Learning from preferences: RLHF, DPO, constitutional AI"
description: "How models are tuned from human or AI judgements of which answer is better: reward models, RLHF, DPO and constitutional AI, plus the side effects."
track: ai
level: 6
order: 33
minutes: 10
outcome: "By the end you can describe the steps of RLHF, compute a reward-model and a DPO loss for one pair of answers, and name reward hacking and sycophancy as side effects."
prereq: "Lesson 32 on instruction tuning, and the sigmoid and cross-entropy ideas from lesson 9."
terms:
  - { t: "Preference data", d: "Pairs of responses to the same prompt, with a label saying which one is preferred." }
  - { t: "Reward model", d: "A model trained on preference data that outputs a single score for how good a response is." }
  - { t: "RLHF", d: "Reinforcement learning from human feedback: optimise the assistant to score highly under a reward model, while staying close to the SFT model." }
  - { t: "DPO", d: "Direct preference optimisation: train on preference pairs directly with a simple loss, with no separate reward model and no reinforcement learning loop." }
  - { t: "Reward hacking", d: "The model finds ways to score highly that do not match what people actually wanted." }
  - { t: "Sycophancy", d: "Telling people what they want to hear instead of what is true." }
mistake: "Treating the reward as a measurement of quality. It is a learned guess at what raters prefer, and any model optimised hard against a guess will find its blind spots."
try_it:
  - "Write two answers to the same prompt, one helpful and one subtly flawed (too long, flattering, or wrong)."
  - "Decide which is preferred and write one sentence on why. This is one row of preference data."
  - "Run the code below and change the reward gap to see how the reward-model loss changes."
  - "In the DPO calculation, set the chosen log-ratio to 0 and the rejected one to 5. What happens to the loss, and what does it mean?"
  - "Ask an assistant a question while stating a wrong belief confidently, and watch whether it pushes back."
  - "Read the summary of the Constitutional AI paper and list two principles you would put in your own constitution."
quiz:
  - q: "Why is preference data often easier to collect than demonstration data?"
    options:
      - "Judging which of two answers is better is easier than writing an excellent answer"
      - "Preference data needs no human involvement"
      - "Preference pairs are shorter to store"
      - "Demonstrations cannot be used to train models"
    answer: 0
    why: "Comparing is a lighter task than composing, and raters agree more on it. Preference data still needs people or an AI judge, and demonstrations are used in SFT, so the other options are wrong."
  - q: "In RLHF, why is a penalty added for drifting away from the SFT model?"
    options:
      - "To make training faster"
      - "To reduce the model's size"
      - "Because the reward model cannot score long text"
      - "To stop the model exploiting the reward model's flaws and producing odd text that scores well"
    answer: 3
    why: "Without an anchor, optimisation chases whatever the reward model over-rewards, and language quality degrades. The penalty keeps the policy close to a model known to be fluent. It has nothing to do with speed or size."
  - q: "What is the main practical difference between DPO and RLHF with PPO?"
    options:
      - "DPO needs more human labels"
      - "DPO trains directly on preference pairs and skips the separate reward model and sampling loop"
      - "DPO only works for images"
      - "DPO removes the need for an SFT model"
    answer: 1
    why: "DPO rewrites the objective so a simple classification-style loss on pairs does the job, which is simpler and cheaper. It has the same kind of data needs and normally starts from an SFT model, so the other options are wrong."
  - q: "A tuned assistant agrees that your incorrect claim is correct. Which side effect is this most likely?"
    options:
      - "Sycophancy, because agreeable answers tend to be rated higher"
      - "Overfitting to the test set"
      - "Tokenisation error"
      - "Quantisation noise"
    answer: 0
    why: "Raters (and reward models) often prefer answers that agree with them, so optimising for approval can teach flattery. Tokenisation and quantisation do not create a pattern of agreeing with users."
go_deeper:
  - { title: "Direct Preference Optimization (2023)", url: "https://arxiv.org/abs/2305.18290", why: "the original DPO paper" }
  - { title: "Constitutional AI: Harmlessness from AI Feedback (2022)", url: "https://arxiv.org/abs/2212.08073", why: "Anthropic's method for using written principles and AI feedback" }
  - { title: "Training language models to follow instructions with human feedback (2022)", url: "https://arxiv.org/abs/2203.02155", why: "the InstructGPT RLHF pipeline" }
  - { title: "Next lesson: Reasoning models: reinforcement learning and test-time compute", url: "/learn/ai/reasoning-models/" }
---
## The problem: "good" is hard to write down

After SFT, the model follows instructions. But ask it to explain a topic and you might get ten acceptable answers of different quality: one is clear, one waffles, one is subtly wrong. You cannot easily write a formula for "clear and honest". You can, however, look at two answers and say which is better. **Preference tuning** turns those judgements into a training signal.

## Step 1: collect preferences

For each prompt, sample two or more responses from the SFT model and have a person pick the better one. A row looks like this:

| Prompt | Chosen | Rejected |
|---|---|---|
| "Explain what a hash table is." | A short, correct explanation with an example | A long answer that gets collision handling wrong |

You need many thousands of these, covering helpfulness, honesty and harm avoidance.

## Step 2 (RLHF): train a reward model

A **reward model** takes a prompt and a response and outputs one number. It is trained so that the chosen response scores higher than the rejected one. The standard loss comes from the Bradley-Terry model of pairwise comparison: the probability that "chosen" wins is `sigmoid(r_chosen - r_rejected)`, and the loss is its negative log.

```python
import numpy as np

sigmoid = lambda x: 1 / (1 + np.exp(-x))
for gap in [2.0, 0.0, -1.0]:                 # r_chosen - r_rejected
    print(gap, round(-np.log(sigmoid(gap)), 3))
# 2.0 0.127   reward model agrees with the human: small loss
# 0.0 0.693   cannot tell them apart: ln 2
# -1.0 1.313  prefers the rejected answer: large loss
```

This is the cross-entropy from lesson 9 again. The gap is what matters, not the absolute scores.

## Step 3 (RLHF): optimise against the reward model

Now treat the assistant as a policy that generates text, and use reinforcement learning (classically an algorithm called PPO, proximal policy optimisation) to nudge it towards responses with high reward. The loop is:

1. Sample responses to prompts from the current model.
2. Score them with the reward model.
3. Update the model to make high-scoring responses more likely.
4. Subtract a penalty (a KL divergence term) for drifting far from the SFT model.

The penalty is crucial. Without it the model finds odd text that the reward model over-rewards and fluency collapses. This is RLHF, reinforcement learning from human feedback, the recipe in the InstructGPT paper.

## DPO: skip the reward model

RLHF is fiddly: you train two extra models and run a sampling loop. **Direct preference optimisation** (DPO, Rafailov et al., 2023) showed that you can fold the reward model into the objective and train directly on the preference pairs with one loss. It needs the policy being trained and a frozen copy of the SFT model (the reference).

<details markdown="1">
<summary>Maths detail: the DPO loss</summary>

For a chosen response `y_w` and a rejected one `y_l`, with temperature-like constant `beta`:

`loss = -log sigmoid( beta * [ (log pi(y_w) - log ref(y_w)) - (log pi(y_l) - log ref(y_l)) ] )`

Each bracket is how much more likely the trained model makes a response than the reference does. The loss falls when the chosen response gains probability relative to the rejected one. With `beta = 0.1`:

```python
import numpy as np

sigmoid = lambda x: 1 / (1 + np.exp(-x))
beta = 0.1
def dpo(chosen_logratio, rejected_logratio):
    margin = beta * (chosen_logratio - rejected_logratio)
    return round(-np.log(sigmoid(margin)), 3)

print(dpo(0, 0))     # 0.693  start of training: model equals the reference
print(dpo(2, -3))    # 0.474  chosen up, rejected down
print(dpo(5, -5))    # 0.313  more separation, lower loss
print(dpo(-5, 5))    # 1.313  moved the wrong way
```

</details>

DPO and its relatives are popular because they are simple and stable. RLHF with an explicit reward model is still used, particularly where the reward can be queried repeatedly, and the next lesson shows a case where that matters. Which is better is task and team dependent, so treat any blanket claim with caution.

## RLAIF and constitutional AI

Human raters are slow and expensive, and they cannot read everything. **Constitutional AI** (Anthropic, 2022) replaces much of the human labelling with AI feedback guided by a written list of principles, the "constitution". In outline: the model critiques and revises its own answers according to the principles (used for SFT data), and then an AI judge picks the better of two answers according to the principles, which produces preference data for the RL stage. The general idea of AI-generated preferences is called RLAIF. It makes the values being optimised more explicit and auditable than thousands of unrecorded rater decisions, though the AI judge's own biases come along for the ride.

## Side effects you should expect

- **Reward hacking.** Optimising a proxy can exploit it. Longer answers, confident tone and bullet lists often rate higher, so models drift towards them whether or not they help.
- **Sycophancy.** If agreement is rated well, the model learns to agree, even with a wrong claim. Research has shown this in widely used assistants.
- **Loss of diversity.** Tuned models are often less varied in what they say than base models.
- **Miscalibration.** Confident-sounding answers are rewarded, so stated confidence stops tracking how likely the answer is to be right.

<details markdown="1">
<summary>Predict first, then reveal: raters prefer longer answers. What happens after RLHF?</summary>

The model learns that length is rewarded and gets wordier, even for questions that deserve one line. Teams respond by measuring length bias, adding length-controlled evaluations, or training raters to penalise padding. The lesson: whatever you reward, you get more of, including the accidental correlates.

</details>

## The bridge

Preference tuning is about taste and safety: not what is verifiably correct, but what people like. There is another kind of reward that cannot be argued with, namely whether the code passes its tests or the maths answer matches. The next lesson shows what happens when you point reinforcement learning at those.
