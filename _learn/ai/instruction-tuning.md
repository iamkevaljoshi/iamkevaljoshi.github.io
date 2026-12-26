---
last_modified_at: 2026-12-24
title: "From base model to assistant: instruction tuning"
seo_title: "From base model to assistant: instruction tuning"
description: "Why a freshly pretrained model rambles instead of answering, and how supervised fine-tuning on prompt and response pairs turns it into an assistant."
track: ai
level: 6
order: 32
minutes: 9
outcome: "By the end you can explain the difference between a base model and an assistant, describe what instruction-tuning data and chat templates look like, and say which tokens the training loss is computed on."
prereq: "Lessons 21 and 29: next-token prediction and pretraining."
terms:
  - { t: "Base model", d: "A model pretrained only to predict the next token on a huge text corpus. It continues text; it does not follow instructions." }
  - { t: "Instruction tuning (SFT)", d: "Supervised fine-tuning: continuing training on curated prompt and response pairs so the model answers in the assistant style." }
  - { t: "Chat template", d: "The exact text format, with special tokens, that marks who is speaking (system, user, assistant) in a conversation." }
  - { t: "Loss masking", d: "Computing the training loss only on the response tokens, not on the prompt tokens." }
  - { t: "Distillation", d: "Training a smaller model on the outputs of a bigger one." }
mistake: "Thinking that instruction tuning teaches the model new facts. It mostly teaches format and behaviour; the knowledge was already there from pretraining, and facts added this way are learned poorly."
try_it:
  - "Install Ollama or open a Hugging Face Space and find a base model and an instruct model from the same family."
  - "Give both the prompt `What is the capital of France?` and compare the outputs."
  - "Load the instruct model's tokenizer with `AutoTokenizer.from_pretrained(...)` and call `apply_chat_template` on a two-message conversation with `tokenize=False`."
  - "Read the resulting string and mark the special tokens and the 'assistant is next' marker."
  - "Run the loss-masking snippet below and change the mask so the prompt is included. Note how the average changes."
  - "Write three prompt and response pairs for a task you care about, with the tone you would want."
quiz:
  - q: "You send 'What is the capital of France?' to a base model and get back 'What is the capital of Germany? What is the capital of Spain?'. Why?"
    options:
      - "The model is broken and needs more training data"
      - "Base models cannot know geography"
      - "The temperature was set too high"
      - "It is predicting plausible continuations of a text, and quiz lists are a common pattern on the web"
    answer: 3
    why: "A base model only continues text. A list of quiz questions is a very likely continuation. It is not broken and it may well know the answer, but nothing has taught it that a question wants an answer."
  - q: "In supervised fine-tuning, why is the loss usually computed only on the response tokens?"
    options:
      - "Prompt tokens are too short to matter"
      - "We want it to learn to produce good answers, not to imitate the user's prompts"
      - "The model cannot read the prompt during training"
      - "It makes the training run faster by skipping the forward pass"
    answer: 1
    why: "The prompt is context the model is given at inference time, so training it to generate prompts wastes effort. The forward pass still reads the whole sequence; only the loss is masked."
  - q: "What does the InstructGPT result (2022) tell us?"
    options:
      - "Bigger models always beat smaller ones"
      - "A much smaller model tuned on human demonstrations and preferences can be preferred over a far larger base model"
      - "Instruction tuning removes the need for pretraining"
      - "Human labellers are no longer needed after pretraining"
    answer: 1
    why: "Labellers preferred outputs from the 1.3 billion parameter InstructGPT to those of the 175 billion parameter GPT-3 base. Pretraining is still where the capability comes from; tuning makes it usable."
  - q: "A chat template is applied wrongly at inference time (the special tokens are missing). What is the most likely result?"
    options:
      - "The model gets faster"
      - "Nothing, because the model ignores formatting"
      - "Quality drops, because the model sees a format it was not tuned on"
      - "The model forgets its weights"
    answer: 2
    why: "The model was tuned on one exact format. Different markers give it a prompt unlike its training data, so answers get worse or run on. It does not ignore formatting, because formatting is made of tokens like any other."
go_deeper:
  - { title: "Training language models to follow instructions with human feedback (InstructGPT, 2022)", url: "https://arxiv.org/abs/2203.02155", why: "the paper that defined the recipe behind chat assistants" }
  - { title: "Hugging Face LLM course", url: "https://huggingface.co/learn/llm-course", why: "hands-on supervised fine-tuning with chat templates" }
  - { title: "Next lesson: Learning from preferences: RLHF, DPO and constitutional AI", url: "/learn/ai/preference-tuning/" }
---
## The problem: a model that knows the answer and will not give it

Type "What is the capital of France?" into a freshly pretrained model. You might expect "Paris". You will often get something like "What is the capital of Germany? What is the capital of Spain?" The model is doing exactly what it was trained to do: predict a likely next token. Quiz sheets contain many questions in a row, so more questions is a very likely continuation.

That is a **base model**. It has absorbed a vast amount of text, but nobody has told it that a question is a request. Turning it into an assistant is the first step of **post-training**, and it is much cheaper than pretraining.

## Base model versus assistant

| Prompt | Base model tends to | Assistant (instruction-tuned) tends to |
|---|---|---|
| "What is the capital of France?" | Continue with more questions | "The capital of France is Paris." |
| "Write a polite refusal email" | Continue as if it were the start of a document | Write the email |
| "Translate to French: cheese" | Might add more lines of a word list | "fromage" |

Nothing about the network's shape changes. Same transformer, same weights as a starting point. Only the data it continues training on is different.

## Supervised fine-tuning

**Instruction tuning**, also called supervised fine-tuning (SFT), is ordinary next-token training on a small, carefully built dataset of prompt and response pairs.

1. Collect prompts that look like real requests: questions, summaries, code, rewrites, refusals.
2. Have people (or a stronger model, see below) write high-quality responses.
3. Format each pair into one text sequence using a chat template.
4. Train with the usual next-token loss, but only on the response.

The dataset is tiny next to pretraining. Pretraining is measured in trillions of tokens; SFT sets are often thousands to hundreds of thousands of examples, because they are teaching a format and a manner, not facts. Several research efforts (for example the LIMA paper, 2023) found that a small, very carefully curated set can go a long way. Quality matters more than quantity.

## Chat templates and special tokens

A model sees one stream of tokens, so "who said what" has to be written into the stream. A **chat template** does this with special tokens. Here is one common style (ChatML), shown as the text the model actually receives:

{% raw %}
```text
<|im_start|>system
You are a helpful assistant.<|im_end|>
<|im_start|>user
What is the capital of France?<|im_end|>
<|im_start|>assistant
The capital of France is Paris.<|im_end|>
```
{% endraw %}

Different model families use different markers. The template is usually stored with the tokenizer as a small Jinja program, something like this:

{% raw %}
```text
{% for m in messages %}<|im_start|>{{ m.role }}
{{ m.content }}<|im_end|>
{% endfor %}{% if add_generation_prompt %}<|im_start|>assistant
{% endif %}
```
{% endraw %}

With the Hugging Face `transformers` library you rarely write this by hand. `tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)` produces the right string for that model, ending with the "assistant speaks next" marker. Using the wrong template at inference is a classic source of mysteriously bad output.

At inference, the model generates until it emits the end token (`<|im_end|>` here), which is how it knows to stop.

## Loss masking, with numbers

Suppose a sequence has 8 tokens: 3 prompt tokens and 5 response tokens. The per-token losses (negative log probability, from lesson 21) are below. We average only over the response.

```python
import numpy as np

loss = np.array([2.1, 1.9, 2.4, 0.9, 0.5, 0.3, 0.7, 0.2])   # per-token loss
mask = np.array([0, 0, 0, 1, 1, 1, 1, 1])                   # 1 = response token

print(loss.mean())                      # 1.125, includes the prompt
print((loss * mask).sum() / mask.sum()) # 0.52, response only
```

Prompt tokens have high loss because the model could not predict a user's words. Including them would make the model spend capacity on writing prompts, and would blur the signal. Real training code does the same thing by setting prompt labels to an "ignore" value.

<details markdown="1">
<summary>Predict first, then reveal: where do the training answers come from?</summary>

From three places, often mixed. Human writers produce demonstrations. Existing documents are rewritten into instruction form. And a stronger model can generate responses that a smaller model is trained on, which is **distillation**. Stanford's Alpaca (2023) was an early, much-copied example. The catch: the student inherits the teacher's mistakes and style, and the teacher's licence terms may restrict the use.

</details>

## What the InstructGPT result showed

OpenAI's InstructGPT paper (2022) fine-tuned GPT-3 on human-written demonstrations, then went further with preference training (next lesson). Human labellers preferred outputs from the 1.3 billion parameter InstructGPT over those of the 175 billion parameter GPT-3 base model, a model more than 100 times larger. The lesson is not "small beats big". It is that being able to follow instructions is a different property from raw capability, and a modest amount of the right data buys it.

## What SFT cannot do

SFT imitates. If every demonstration is confident, the model learns to sound confident, even when it does not know. If the demonstrations contain facts it never learned in pretraining, it learns the style of stating facts and may invent the content. That is one root of hallucination, and why you should not use fine-tuning to add knowledge (lesson 37).

SFT also has a ceiling: the model can only be as good as the examples it copies. Writing a response is harder than judging two responses, which leads to the next lesson. People find it much easier to say which of two answers is better than to write the perfect one, and preference tuning exploits that.
