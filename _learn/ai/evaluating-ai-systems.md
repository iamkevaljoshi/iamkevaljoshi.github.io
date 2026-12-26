---
last_modified_at: 2026-12-24
title: "Evaluating AI: benchmarks, eval sets and LLM-as-judge"
seo_title: "Evaluating AI: benchmarks, eval sets and LLM-as-judge"
description: "How to tell whether an AI feature actually works: read public benchmarks with suspicion, build your own eval set, and use LLM judges without fooling yourself."
track: ai
level: 8
order: 44
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can build a small eval set for your own AI feature, choose between code checks and an LLM judge, and explain why leaderboard scores are not proof."
prereq: "Lesson 35 on prompting (prompts are versioned and tested) and lesson 11 on metrics and baselines."
terms:
  - { t: "Benchmark", d: "A fixed public set of questions with known answers, used to compare models." }
  - { t: "Contamination", d: "When benchmark questions or answers leak into a model's training data, so the score measures memory rather than skill." }
  - { t: "Eval set", d: "Your own collection of realistic inputs, each with a way to decide whether the output is acceptable." }
  - { t: "Error analysis", d: "Reading real outputs and labelling why the bad ones failed, before choosing any metric." }
  - { t: "LLM-as-judge", d: "Using a language model to grade another model's output against a rubric." }
  - { t: "Regression test", d: "A check, run on every change, that old behaviour still works." }
mistake: "Picking the model with the best public benchmark score and shipping it without testing on your own inputs. The leaderboard measured someone else's task."
try_it:
  - "Choose one AI feature you use or could build, for example summarising support tickets."
  - "Collect 30 realistic inputs. Include a few awkward ones: empty, very long, in another language, or adversarial."
  - "Run them through any model and read every output. Write one line per bad output saying what went wrong."
  - "Group the lines into three to five failure modes and count each."
  - "For the most common failure mode, write a check in code (a regex, a length limit, a JSON parse). If it cannot be code, write a one-sentence judge rubric."
  - "Change the prompt, rerun all 30 inputs and compare the counts. Did you fix one mode and break another?"
quiz:
  - q: "A model scores 90% on a famous public benchmark. What does that tell you about your customer-support bot?"
    options:
      - "Little by itself, because the benchmark measures a different task and may be contaminated"
      - "It will answer about 90% of your customers' questions correctly"
      - "Nothing at all, because benchmarks are always fabricated"
      - "That you can skip building an eval set"
    answer: 0
    why: "Benchmarks are a rough signal of general capability. They do not measure your inputs, your documents or your tone. Saying they are meaningless is too strong, and saying they transfer directly is the trap."
  - q: "What should you do first when a new AI feature behaves badly?"
    options:
      - "Switch to the biggest available model"
      - "Add an LLM judge scoring fluency from 1 to 10"
      - "Read 20 to 50 real outputs and label the failure modes"
      - "Write a larger prompt with more rules"
    answer: 2
    why: "You cannot choose a useful metric until you know how the system fails. A generic judge score or a bigger model are guesses made before the diagnosis."
  - q: "Which check should be plain code rather than an LLM judge?"
    options:
      - "Does the answer sound friendly?"
      - "Is the output valid JSON with the required fields?"
      - "Is the explanation convincing?"
      - "Does the summary capture the main point?"
    answer: 1
    why: "Anything you can verify mechanically should be: it is cheaper, instant and never disagrees with itself. Judges are for qualities that need reading, such as tone or faithfulness."
  - q: "You use a judge model and it prefers longer answers and its own vendor's style. What is the right response?"
    options:
      - "Trust it, since a stronger model is always right"
      - "Compare its grades with human labels on a sample, then fix the rubric or swap the judge"
      - "Average ten different judges and stop checking"
      - "Ask it to be less biased in the prompt and move on"
    answer: 1
    why: "Judges have known biases (position, verbosity, self-preference). The only reliable cure is calibrating against human labels. A polite instruction does not remove a bias you have not measured."
go_deeper:
  - { title: "Your AI product needs evals (Hamel Husain)", url: "https://hamel.dev/blog/posts/evals/", why: "the practical error-analysis-first method this lesson follows" }
  - { title: "Why OpenAI no longer evaluates SWE-bench Verified", url: "https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/", why: "a primary-source case study in benchmark contamination" }
  - { title: "ARC-AGI-3 launch", url: "https://arcprize.org/blog/arc-agi-3-launch", why: "what an interactive reasoning benchmark looks like" }
  - { title: "Prompting and context engineering", url: "/learn/ai/prompting-and-context-engineering/", why: "prompts as code, tested against an eval set" }
  - { title: "Next lesson: AI in production: cost, latency, caching and observability", url: "/learn/ai/ai-in-production/" }
---
## The problem: a demo is not a test

You build a feature that summarises insurance claims. It looks brilliant on the three examples you tried. A week after launch, a customer finds that it invents a claim number. Nothing in your process could have caught that, because your process was "it looked fine".

Traditional software has unit tests because code is deterministic. AI output is not, so teams skip testing and rely on vibes. The fix is not to give up on testing. It is to test differently: with a set of realistic examples, a way of grading each, and a number you can watch go up or down.

## What public benchmarks tell you

A benchmark is a fixed exam. Models are compared on it, and the scores appear in launch announcements. They are useful for a rough sense of general capability. They are poor evidence for your task, for three reasons.

1. **Saturation.** Once the top models all score in the nineties, the test can no longer separate them. At the time of writing (December 2026), MMLU (a broad multiple-choice knowledge test) is regarded as saturated, and GPQA (graduate-level science questions) is close to it.
2. **Contamination.** If questions and answers sit on the public web, they can end up in training data. The model then looks clever because it has seen the exam. At the time of writing (December 2026), OpenAI said in February 2026 that it had stopped reporting SWE-bench Verified, a coding benchmark, because of contamination and flawed tests, and now recommends SWE-bench Pro instead ([OpenAI's explanation](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/)). Treat any single coding score with care.
3. **Mismatch.** A benchmark measures one task format. Your users write messy, domain-specific questions.

Newer, harder tests keep appearing, for example Humanity's Last Exam (HLE) and the ARC-AGI-3 interactive reasoning benchmark ([launched in March 2026](https://arcprize.org/blog/arc-agi-3-launch)). Check each one's current status before leaning on it. The pattern is stable even when the names change: a benchmark gets hard, gets saturated, gets contaminated, gets replaced.

## Your own eval set beats the leaderboard

An eval set is a spreadsheet. Each row has an input, and either an expected answer or a rule for judging the output. Thirty to a hundred well-chosen rows is enough to begin. Start with real inputs (support tickets, logs of questions) and add the awkward cases: empty input, very long input, other languages, attempts to break the system.

The order matters, and this is the part most teams get backwards:

1. **Error analysis first.** Run the system on 20 to 50 inputs and read every output. Write a short note for each failure. Group the notes into failure modes ("invents identifiers", "ignores the date", "too wordy").
2. **Then choose the metric** that targets your top failure mode.
3. **Then automate** so it runs on every change.

## Code checks and LLM judges

| Check type | Use it for | Strengths | Weakness |
|---|---|---|---|
| Code (regex, JSON parse, string match, unit test on generated code) | Format, length, required fields, exact facts, "does the code pass its tests" | Fast, free, deterministic | Cannot judge meaning |
| LLM-as-judge | Faithfulness to a source, tone, helpfulness, "does this answer the question" | Scales to open-ended text | Biased and noisy |
| Human review | Calibration, hard cases | The reference | Slow and expensive |

Judges have well-documented biases: **position bias** (preferring the first of two answers), **verbosity bias** (preferring longer ones) and **self-preference** (favouring text from its own model family). To use one safely, give it a narrow rubric ("Does the answer contain any claim not supported by the passage? Answer yes or no"), prefer yes/no or small scales to 1 to 10, and **calibrate** it: have a person label 50 outputs, then measure how often the judge agrees. If agreement is poor, fix the rubric before you trust the number.

A worked example. You label 100 outputs by hand and your judge agrees with you on 88. Of the 12 disagreements, 10 are outputs the judge passed and you rejected. So the judge is lenient. Suppose it passed 90 of the 100 outputs: 10 of those 90 passes were wrong, so when it says "pass", it is wrong about one time in nine on this sample (11 per cent). A reported 95% pass rate should be read with that in mind. You only learn this by checking.

<details markdown="1">
<summary>Predict first, then reveal: your eval set is 40 rows and the new prompt scores 85% against 80% for the old one. Ship it?</summary>

Not on that evidence alone. On 40 rows, a five point gap is two rows. A different sample could easily flip it. Look at which rows changed: if the new prompt fixed the failure mode you targeted and broke nothing important, that is a good sign. If it fixed two rows and broke two others, it is noise. Grow the set, especially with cases around the rows that flipped, before you decide.

</details>

## Regression testing

Treat the eval set like a test suite. Run it whenever you change the prompt, the model, the retrieval settings or a tool description. Fail the build if a key metric drops below a threshold you chose in advance. Providers retire and update models, so the same prompt can behave differently next quarter. A suite that runs weekly catches that before customers do. Add every production failure you discover as a new row, so the same bug cannot return.

You can now measure whether the system works. The next lesson looks at what it costs to run, and how to keep it fast and affordable once real traffic arrives.
