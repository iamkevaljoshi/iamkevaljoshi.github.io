---
last_modified_at: 2026-12-24
title: "Prompting and context engineering"
description: "Write prompts that work, then go beyond them: manage the whole token budget, retrieve just in time, trim tool output, and test prompts like code."
track: ai
level: 6
order: 35
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can write a structured prompt with instructions, examples and format, explain context engineering, and set up a simple eval loop for a prompt."
prereq: "Lessons 25 and 28 on tokens and decoding, and lesson 32 on chat templates."
terms:
  - { t: "System prompt", d: "Instructions at the start of a conversation that set the role, rules and format, normally supplied by the developer." }
  - { t: "Few-shot prompting", d: "Including a few worked input and output examples in the prompt so the model copies the pattern." }
  - { t: "Context window", d: "The maximum number of tokens (prompt plus output) the model can handle in one request." }
  - { t: "Context engineering", d: "Deciding what goes into the model's context on every step: instructions, tools, retrieved data, history and tool results." }
  - { t: "Compaction", d: "Summarising a long history into a shorter one so the work can continue within the window." }
mistake: "Fixing a bad answer by making the prompt longer and angrier (IMPORTANT, NEVER, ALWAYS) without looking at what the model actually received or testing the change against examples."
try_it:
  - "Take a task you do often, such as summarising meeting notes, and write a one-line prompt for it."
  - "Rewrite it with a role, the audience, the output format, one example and an instruction on what to do when information is missing."
  - "Collect 10 real inputs. Run both prompts and score the outputs yes or no against two criteria you write down first."
  - "Run the token budget snippet below with your own numbers for an agent that makes many tool calls."
  - "Look at one real tool result you pass to a model. Cut it to the fields the model needs and compare answer quality."
  - "Save the prompt in a file under version control with the eval inputs beside it."
quiz:
  - q: "Which change usually improves a prompt most reliably?"
    options:
      - "Stating the task, audience, format and one or two examples clearly"
      - "Adding capital letters and threats"
      - "Making it as long as possible"
      - "Asking the model to be creative"
    answer: 0
    why: "Models respond to clear specification, and examples show the pattern better than description. Shouting and length add noise. 'Be creative' is a style request, not a specification."
  - q: "What is the central idea of context engineering?"
    options:
      - "Use the biggest possible context window"
      - "Put every document you own into every request"
      - "Write the system prompt once and never change it"
      - "Curate the smallest set of high-signal tokens the model needs at each step"
    answer: 3
    why: "Models degrade as irrelevant text accumulates, and every token costs money and time. The goal is the right information at the right moment, not the most information."
  - q: "An agent calls a search tool ten times and each result is 3,000 tokens of raw HTML. What is the best fix?"
    options:
      - "Return only the relevant extracted fields, and store the rest outside the context"
      - "Switch to a longer-context model and keep everything"
      - "Ask the model to ignore the noise"
      - "Remove the tool"
    answer: 0
    why: "Trimming tool output removes the noise at its source. A longer window delays the problem and still costs money; telling the model to ignore noise does not remove it from the context."
  - q: "You edit a production prompt and one customer complaint goes away. What should you do before shipping?"
    options:
      - "Ship it, since the complaint is fixed"
      - "Run it against your saved eval set to check nothing else got worse"
      - "Add more instructions in capital letters"
      - "Raise the temperature"
    answer: 1
    why: "Prompts are code with unpredictable side effects: fixing one case can break others. A saved set of inputs and checks is how you see that. One fixed complaint is an anecdote, not evidence."
go_deeper:
  - { title: "Building effective agents (Anthropic, December 2024)", url: "https://www.anthropic.com/engineering/building-effective-agents", why: "practical advice on prompts, tools and simple patterns; the later article 'Effective context engineering for AI agents' (September 2025) is on the same blog" }
  - { title: "Lost in the Middle: how language models use long contexts (2023)", url: "https://arxiv.org/abs/2307.03172", why: "why position and length affect what the model uses" }
  - { title: "Your AI product needs evals", url: "https://hamel.dev/blog/posts/evals/", why: "how to test prompts properly" }
  - { title: "Next lesson: Retrieval-augmented generation: chunking, hybrid search and reranking", url: "/learn/ai/retrieval-augmented-generation/" }
---
## The problem: the same model, wildly different results

Two developers use the same model. One types "summarise this" and gets a vague paragraph. The other writes who the reader is, what to include, the shape of the answer and one sample, and gets something they can paste into a report. The model did not change. The context it was given did.

A model can only act on the tokens in front of it. Everything in this lesson is about choosing those tokens well.

## A prompt that works

Good prompts are mostly good specifications. A reliable shape:

| Part | What to write | Example |
|---|---|---|
| Role and audience | Who the model is and who it writes for | "You are a support analyst writing for engineers." |
| Task | One clear job | "Classify each ticket as bug, billing or other." |
| Context | The data, clearly delimited | `<ticket>...</ticket>` |
| Examples | Two or three input and output pairs (few-shot) | A short ticket with its label |
| Output format | Exactly what to return | "Return JSON with keys `label` and `reason`." |
| Escape hatch | What to do when unsure | "If the ticket is unclear, label it `other`." |

Some habits that help:

- **Be specific and positive.** "Answer in two sentences" beats "don't be long".
- **Separate instructions from data** using headings or XML-style tags, so pasted text cannot be mistaken for instructions.
- **Show, don't only tell.** Examples fix format and tone better than adjectives. Include a hard case, not just easy ones.
- **Let it think when the task is hard.** Ask for reasoning before the answer, or use a reasoning model (lesson 34). For simple tasks, skip it.
- **Put long documents first and the question last**, which tends to work better on long inputs.

**System versus user.** The system prompt holds standing rules (role, tone, format, boundaries) and comes from you. The user turn holds the request. Both are just tokens, and later lessons show why you must never assume the model will always obey the system prompt over text in the data (lesson 46).

## From prompts to context engineering

A single prompt is a one-shot. Real applications run many steps: the model calls tools, reads results, retrieves documents, carries history. At each step something decides what is in the window. That decision is **context engineering**, a term that spread in mid-2025 and that Anthropic wrote up in September 2025, for the shift from "write a good prompt" to "curate the whole token budget".

Why not just stuff everything in? Three reasons:

1. **Attention is finite.** Models tend to use information at the start and end of a long context better than the middle (the "lost in the middle" finding, 2023), and extra irrelevant text can distract. Practitioners sometimes call this context rot.
2. **Cost and latency grow with tokens.** You pay for the whole prompt on every step (lesson 45).
3. **The window is a hard limit.** Even very large windows fill up in long agent runs.

Techniques that follow:

- **Retrieve just in time.** Keep identifiers (file paths, document IDs) in context and fetch content when needed, instead of preloading everything. The next lesson builds on this.
- **Trim tool results.** Return the fields the model needs, not the raw response.
- **Compact history.** When a conversation nears the limit, summarise it and continue with the summary. Keep decisions and open tasks, drop chatter.
- **Keep notes outside the window.** Let the model write progress to a file and read it back later (lesson 42).
- **Keep the stable part first.** A fixed prefix (instructions, tool definitions) can be cached by providers, which cuts cost and latency (lesson 45).

### The budget, with numbers

An agent makes 10 search calls in a run. Each raw result is 3,000 tokens. Trimmed to the useful fields, each is 500.

```python
calls, raw, trimmed = 10, 3_000, 500
print(calls * raw)       # 30000 tokens of tool output in the window
print(calls * trimmed)   # 5000
print(calls * raw / (calls * trimmed))   # 6.0x less context
```

And because every later step re-reads the whole window, the 25,000-token saving is paid back on every step that follows, not once.

<details markdown="1">
<summary>Predict first, then reveal: your answers got worse after you added more background documents. Why?</summary>

More context is not more signal. If the extra documents are only loosely related, they compete for attention with the passage that matters, push the useful part into the middle of a long prompt, and may contain conflicting statements. The fix is usually better selection (retrieval, filtering, trimming), not a bigger prompt. Test it: remove the documents one by one and watch the quality on your eval set.

</details>

## Prompts are code: version and test them

A prompt change is a behaviour change. Treat it that way:

1. **Version it.** Keep prompts in files, in the repository, with review.
2. **Build a small eval set.** Ten to fifty real inputs with a clear check for each (an exact label, a required field, a rubric).
3. **Run it on every change.** Compare before and after, so fixing one case does not quietly break three others.
4. **Read the outputs.** Numbers hide failure modes that a few minutes of reading will show.

This is the seed of the evaluation practice in lesson 44. Start with ten examples today. Ten real ones beat zero perfect ones.

## The bridge

Prompts and context decide what the model sees. But a model cannot use what it was never shown, such as your company's documents or this morning's news. The next lesson covers retrieval-augmented generation, the standard way to find the right passages and put them in context.
