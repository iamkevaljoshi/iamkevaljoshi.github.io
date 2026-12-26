---
last_modified_at: 2026-12-24
title: "Language models: predicting the next token"
description: "What a language model is: the probability of the next token. Build a count table by hand, sample from it, and score it with log loss and perplexity."
track: ai
level: 4
order: 21
minutes: 9
outcome: "By the end you can build a bigram language model from counts, generate text from it, and compute its negative log-likelihood and perplexity."
prereq: "Lesson 5 on probability and logs, lesson 9 on cross-entropy, and lesson 19 on embeddings."
terms:
  - { t: "Language model", d: "A model that assigns a probability to the next token given the tokens before it." }
  - { t: "Token", d: "The unit of text a model reads and writes: a character, a word or a piece of a word. Lesson 25 covers how tokens are chosen." }
  - { t: "Bigram", d: "A pair of adjacent tokens. A bigram model predicts the next token from only the single token before it." }
  - { t: "Negative log-likelihood (NLL)", d: "The average of −log p over the tokens the model should have predicted. Lower is better. It is the same as cross-entropy loss." }
  - { t: "Perplexity", d: "exp(NLL). Read it as the number of equally likely choices the model is effectively hesitating between at each step." }
  - { t: "Self-supervised learning", d: "Learning where the labels come from the data itself, such as using each next token in a text as the answer for the tokens before it." }
mistake: "Judging a language model by how good its samples look on a few tries. Samples are cherry-pickable. Measure loss or perplexity on held-out text, and look at samples as a sanity check, not as the score."
try_it:
  - "Run the code below and check that the counts match the table and that the NLL is 0.366."
  - "Change the corpus by adding the sentence 'the dog sat on the mat .' and predict how P(sat | cat) will change before you rerun."
  - "Compute the probability and NLL of 'the dog ran .' with the original corpus. What goes wrong, and why?"
  - "Add one to every count (add-one smoothing) and recompute. What is the probability of an unseen pair now?"
  - "Generate ten samples with different random seeds. Do all of them stay within the corpus's own patterns?"
  - "Work out the perplexity of a model that always spreads probability evenly over 27 characters."
quiz:
  - q: "A bigram model has seen 'the' followed by 'cat' twice and by 'mat' once. What is P(cat | the)?"
    options:
      - "1/2"
      - "2/3"
      - "1/3"
      - "2"
    answer: 1
    why: "Divide the count of the pair (2) by the count of everything that followed 'the' (2 + 1 = 3). A probability must be at most 1, so 2 cannot be right, and 1/2 would ignore that 'cat' was seen twice."
  - q: "A model gives the correct next token a probability of 0.5 on every step. What are its NLL and perplexity?"
    options:
      - "NLL 0.5 and perplexity 0.5"
      - "NLL about 0.69 and perplexity 2"
      - "NLL 2 and perplexity 0.69"
      - "NLL about 0.69 and perplexity 0.5"
    answer: 1
    why: "NLL is −ln(0.5), about 0.693, and perplexity is exp(0.693) = 2: the model is as unsure as a fair coin flip. Perplexity is always at least 1, so any answer below 1 is impossible."
  - q: "Why is predicting the next token called self-supervised?"
    options:
      - "A human labels every sentence by hand"
      - "The model labels its own mistakes after training"
      - "It only works on text that has already been summarised"
      - "The text itself supplies the label for every position, so no human labelling is needed"
    answer: 3
    why: "The answer for 'the cat' is simply the next word in the text. Any text becomes training data. This is why language models can train on far more data than hand-labelled tasks allow."
  - q: "Why can't we just use a longer-context count table, such as a table of 'the previous 100 tokens'?"
    options:
      - "Almost every long context is unique, so the table would be astronomically large and mostly empty"
      - "Counts cannot be turned into probabilities"
      - "Language does not depend on earlier words"
      - "Tables only work for numbers, not words"
    answer: 0
    why: "The number of possible contexts grows exponentially with length, and nearly all of them are never seen. Neural networks fix this by generalising across similar contexts, which a count table cannot. Language clearly does depend on earlier words, which is the reason to want long contexts."
go_deeper:
  - { title: "makemore (Andrej Karpathy)", url: "https://karpathy.ai/zero-to-hero.html", why: "the video series whose first lesson builds exactly this bigram model" }
  - { title: "A Neural Probabilistic Language Model (Bengio et al., 2003)", url: "https://www.jmlr.org/papers/v3/bengio03a.html", why: "the paper that replaced count tables with learned embeddings and a neural network" }
  - { title: "How AI answers: an interactive demo", url: "/tools/how-ai-answers/", why: "watch next-token probabilities shape an answer" }
  - { title: "Next lesson: Before transformers: recurrent networks and their limits", url: "/learn/ai/rnns-and-their-limits/" }
---
## The problem: finishing your sentence

Your phone suggests the next word as you type. "See you" becomes "soon", "later" or "tomorrow". It does not know your plans. It has seen a great deal of text and learned which words tend to follow which.

A **language model** is exactly that function made precise: given the text so far, assign a probability to every possible next **token** (a character, word or piece of a word). Everything a chatbot does, answering questions, writing code, summarising, is built by asking this one question over and over. The rest of this course is mostly about doing it better.

## The simplest language model: a count table

Take a tiny corpus and add a full stop token as a sentence marker:

```text
the cat sat on the mat . the cat ran .
```

A **bigram** model looks only at the previous token. Count how often each token follows each other token, then divide by the row total.

| Previous | Next | Count | Probability |
|---|---|---|---|
| the | cat | 2 | 2/3 = 0.667 |
| the | mat | 1 | 1/3 = 0.333 |
| cat | sat | 1 | 0.5 |
| cat | ran | 1 | 0.5 |
| sat | on | 1 | 1.0 |
| on | the | 1 | 1.0 |
| mat | . | 1 | 1.0 |
| ran | . | 1 | 1.0 |
| . | the | 1 | 1.0 |

```python
import numpy as np
from collections import Counter

tokens = "the cat sat on the mat . the cat ran .".split()
pairs = Counter(zip(tokens[:-1], tokens[1:]))
prev_total = Counter(tokens[:-1])

def p(nxt, prev):
    return pairs[(prev, nxt)] / prev_total[prev]

print(p("cat", "the"))      # 0.666...

# negative log-likelihood of "the cat sat on the mat ."
seq = tokens[:7]
probs = [p(b, a) for a, b in zip(seq[:-1], seq[1:])]
nll = -np.mean(np.log(probs))
print(round(float(nll), 3), round(float(np.exp(nll)), 3))   # 0.366 1.442

# generate by repeated sampling
rng = np.random.default_rng(0)
vocab = sorted(set(tokens))
word, out = "the", ["the"]
while word != ".":
    weights = np.array([p(v, word) for v in vocab])
    word = rng.choice(vocab, p=weights)
    out.append(str(word))
print(" ".join(out))
```

## Generation is repeated sampling

To write text, start with a token, look up its row of probabilities, draw the next token at random in proportion to those probabilities, then repeat with the new token. The loop above does that until it draws a full stop. From "the", it picks "cat" two times in three and "mat" one time in three, so you might get "the mat ." or "the cat ran .", or a longer path such as "the cat sat on the mat ." Because the model sees only one token of history, it cannot know that "the mat ." is a poor ending in a different story. It has no memory beyond the last word.

Real models use the same loop. What changes is how the probabilities are computed (a deep network, not a table) and how many tokens of history they see (thousands or more). Lesson 28 covers how the sampling step can be tuned.

## Scoring a model: log loss and perplexity

"Looks plausible" is not a metric. We want a number. The model assigns a probability to the token that actually came next. The **negative log-likelihood** (NLL) is the average of −ln p over all positions. It is the cross-entropy from lesson 9, applied to every token.

For "the cat sat on the mat ." the six transitions have probabilities 0.667, 0.5, 1, 1, 0.333 and 1. Their −ln values are 0.405, 0.693, 0, 0, 1.099 and 0, which average to 0.366. Raise e to that power and you get **perplexity** 1.44. A perplexity of 1.44 means the model behaves as if it were choosing between about 1.44 equally likely options at each step. It is nearly certain, because we scored it on the very text it counted.

A useful reference point is the model that knows nothing. Spread probability evenly over 27 characters (26 letters and a full stop) and the NLL is ln 27 = 3.296, the perplexity exactly 27. Any model worth using must beat that, and the honest test is on text it has not seen.

<details markdown="1">
<summary>Predict first, then reveal: what if the model meets a pair it never saw?</summary>

The count is 0, so the probability is 0, and −ln 0 is infinite. One unseen pair ruins the whole score. The standard patch is smoothing: add a small count, such as 1, to every possible pair before normalising, so nothing has probability exactly zero. Neural models avoid the problem differently. They output a softmax over the whole vocabulary, which is never exactly 0 for any token.

</details>

## Why next-token prediction scales

Three properties make this one simple task the foundation of modern AI.

First, it is **self-supervised** (lesson 2). The label for every position is just the next token in the text. No human has to annotate anything, so every book, web page and code repository becomes training data.

Second, the task is demanding. To predict the next word of a legal contract, a physics proof or a bug-ridden program well, the model has to pick up grammar, facts and some reasoning. The objective is simple, but doing well at it forces the model to learn a lot.

Third, the same loss works at any size, so you can pour in more data and compute and keep measuring progress with one number. Lesson 29 returns to how that loss falls predictably as models grow.

## Why not just use bigger tables?

You could count trigrams (two tokens of history) or longer. The trouble is combinatorial. With a 50,000-token vocabulary there are 50,000 × 50,000 = 2.5 billion possible two-token contexts, and a context of 100 tokens has more possibilities than there are atoms in the observable universe. Almost every long context is unique, so a table has never seen it. Claude Shannon studied letter-pair statistics of English in the 1940s, and n-gram models stayed standard for decades, but they cannot share what they learn between similar contexts.

Yoshua Bengio and colleagues (2003) proposed the alternative: give each token an embedding (lesson 19), feed a few of them into a neural network, and output a softmax over the next token. Similar contexts have similar embeddings and so get similar predictions. The project at the end of this level builds both versions, a count table and a small neural net, on the same data so you can compare their losses.

## What to remember

- A language model is a probability distribution over the next token.
- Counts give the simplest one, and sampling from it generates text.
- NLL (cross-entropy) and perplexity are the numbers to judge it by, on held-out text.
- The labels are free, which is why this scales.

A bigram sees one token of history. A neural network can see more, but how should it carry information along a sequence? The next lesson covers the first big answer, the recurrent network, and where it ran out of road.
