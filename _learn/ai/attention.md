---
last_modified_at: 2026-12-24
title: "Attention: letting tokens look at each other"
description: "Queries, keys and values, scaled dot-product attention worked on three tokens, causal masking, multiple heads, and why attention cost grows with length squared."
track: ai
level: 5
order: 26
minutes: 10
outcome: "By the end you can compute a small self-attention layer by hand, and explain what the mask, the scaling and the heads each do."
prereq: "Lesson 5 (dot products and softmax), lesson 19 (embeddings) and lesson 22 (why recurrent networks struggle)."
terms:
  - { t: "Self-attention", d: "A layer where each token builds a new vector as a weighted mix of the vectors of tokens in the same sequence." }
  - { t: "Query, key, value", d: "Three vectors made from each token. The query asks, the key advertises, and the value is what gets passed on." }
  - { t: "Causal mask", d: "A rule that stops a token from looking at tokens that come after it, so the model cannot cheat when predicting the next token." }
  - { t: "Multi-head attention", d: "Several attention computations in parallel, each with its own learned projections, whose outputs are joined." }
  - { t: "Quadratic cost", d: "Cost that grows with the square of the sequence length, because every token is compared with every other." }
mistake: "Thinking attention weights are a clean explanation of why the model said something. They show where information flowed in one layer and head, not a full account of the model's reasoning."
try_it:
  - "Copy the NumPy code below and run it. Confirm each row of the weights sums to 1."
  - "Change the key of token 3 to [0, 0] and predict what happens to the weights in its row, then check."
  - "Turn the causal mask off and on. Which rows change, and which do not?"
  - "Open poloclub.github.io/transformer-explainer/ and type a short sentence. Find the attention heatmap."
  - "Work out how many token-to-token scores a 1,000-token and a 10,000-token sequence need. Divide the two."
quiz:
  - q: "In self-attention, what does a token's query get compared against?"
    options:
      - "The keys of the tokens it is allowed to see, including its own"
      - "Only the value of the previous token"
      - "The vocabulary table"
      - "The model's output logits"
    answer: 0
    why: "Scores are query-key dot products. The values are only used afterwards, to build the output. Comparing against the vocabulary happens at the very end of the model, not inside attention."
  - q: "Why are the scores divided by the square root of the key dimension?"
    options:
      - "To make the weights add up to 1"
      - "To stop large dot products from pushing the softmax into near one-hot, which gives tiny gradients"
      - "To make the computation run faster"
      - "To remove the effect of the mask"
    answer: 1
    why: "Dot products grow with dimension. Without scaling, softmax saturates. Making the weights add to 1 is the softmax's job, not the scaling's."
  - q: "What does the causal mask do in a GPT-style model?"
    options:
      - "It hides the first token to reduce bias"
      - "It randomly drops half the attention weights"
      - "It removes padding tokens"
      - "It sets scores for future positions to minus infinity so their weights become zero"
    answer: 3
    why: "During training every position predicts its own next token in parallel, so each must be blocked from seeing later tokens. Random dropping is dropout, a different technique."
  - q: "You double the length of the input. Roughly what happens to the attention score matrix?"
    options:
      - "It doubles in size"
      - "It stays the same"
      - "It becomes four times bigger"
      - "It halves"
    answer: 2
    why: "Every token is scored against every token, so n tokens give n times n scores. Doubling n quadruples them. This is the reason long context needs special engineering."
go_deeper:
  - { title: "Attention Is All You Need (Vaswani et al., 2017)", url: "https://arxiv.org/abs/1706.03762", why: "the original paper that introduced the transformer" }
  - { title: "Transformer Explainer", url: "https://poloclub.github.io/transformer-explainer/", why: "run a real GPT-2 in your browser and watch attention happen" }
  - { title: "The Illustrated Transformer", url: "https://jalammar.github.io/illustrated-transformer/", why: "the classic picture-led walk-through" }
  - { title: "Next lesson: The transformer, layer by layer", url: "/learn/ai/transformer-block/" }
---
## The problem: a word needs its neighbours

Read: "The trophy didn't fit in the suitcase because it was too big." What does "it" mean? You look back at "trophy". Change "big" to "small" and "it" now means the suitcase. A model that predicts the next word needs the same ability: each position must pull in information from other positions, and *which* positions depends on the content.

Recurrent networks (lesson 22) pass information along one step at a time, so distant words fade. **Attention** lets every token look directly at every earlier token in a single step.

## Queries, keys and values

Each token is a vector. From it we make three new vectors using three learned weight matrices:

- **Query** (q): what this token is looking for.
- **Key** (k): what this token offers, like a label on a folder.
- **Value** (v): the actual content it hands over if chosen.

The recipe for one token:

1. Dot its query with every key. High dot product means "relevant".
2. Divide by √d, where d is the vector size.
3. Apply softmax to turn scores into weights that sum to 1.
4. Output the weighted sum of the values.

In one line: `output = softmax(Q Kᵀ / √d) V`.

Think of a search engine: the query is your search, keys are page titles, values are page contents. The difference is that the match is soft. You get a blend of everything, weighted by relevance.

## A worked example with three tokens

Suppose three tokens, with 2-dimensional vectors already produced by the projections:

| Token | q | k | v |
|---|---|---|---|
| 1 | [1, 0] | [1, 1] | [1, 0] |
| 2 | [0, 1] | [0, 1] | [1, 1] |
| 3 | [1, 1] | [1, 2] | [2, 1] |

Take token 3. Its query [1, 1] dotted with each key gives 2, 1 and 3. Divide by √2 ≈ 1.414 to get about 1.414, 0.707 and 2.121. Softmax gives weights of about **0.284, 0.140 and 0.576**. The output is 0.284·[1,0] + 0.140·[1,1] + 0.576·[2,1] ≈ **[1.576, 0.716]**. Token 3 mostly borrows from itself and a good deal from token 1.

Here is the whole layer, which you can run:

```python
import numpy as np

def softmax(z):
    e = np.exp(z - z.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)

Q = np.array([[1, 0], [0, 1], [1, 1]], float)
K = np.array([[1, 1], [0, 1], [1, 2]], float)
V = np.array([[1, 0], [1, 1], [2, 1]], float)

scores = Q @ K.T / np.sqrt(2)
mask = np.triu(np.ones((3, 3), bool), k=1)   # True above the diagonal = future
scores = np.where(mask, -np.inf, scores)
weights = softmax(scores)
print(weights.round(3))
print((weights @ V).round(3))
```

## The causal mask

A GPT-style model is trained so that every position predicts the *next* token, all positions in parallel. If token 2 could see token 3, it would simply copy the answer. The fix is a **causal mask**: set the scores for future positions to minus infinity before softmax, so their weights become exactly zero.

The code above applies it. The result for the three tokens:

| Token | Weights over tokens 1, 2, 3 | Output |
|---|---|---|
| 1 | [1.0, 0, 0] | [1.0, 0.0] |
| 2 | [0.5, 0.5, 0] | [1.0, 0.5] |
| 3 | [0.284, 0.140, 0.576] | [1.576, 0.716] |

Token 3 is last, so the mask changes nothing for it. This is also why generation can reuse earlier work, which you will see in the lesson on inference.

## Multiple heads

One attention pattern is limiting. A word may need to attend to its subject, its previous word and a matching bracket at once. **Multi-head attention** runs several attentions in parallel on smaller slices of the vector (for example 12 heads of 64 dimensions inside a 768-dimensional model), then concatenates the results and mixes them with one more matrix. Researchers have found heads that specialise, for example in copying earlier text, but heads are learned, not designed, and most do not have a tidy human description.

## The price: n squared

Scores form an n × n table: every token against every token. At 1,000 tokens that is a million scores per head per layer. At 10,000 tokens it is 100 million, which is 100 times more for 10 times the length. Memory and compute for this step grow with the square of the length. Much of the engineering of long-context models (lesson 30) is about taming this.

<details markdown="1">
<summary>Predict first, then reveal: what does token 1 attend to under the causal mask?</summary>

Only itself. It has no earlier tokens, so softmax over a single allowed score gives weight 1.0, and its output is exactly its own value vector, [1, 0]. The first position in any sequence can only ever see itself, which is one reason models start from a special beginning-of-text token.

</details>

<details markdown="1">
<summary>Maths detail: why divide by √d?</summary>

If query and key entries are independent with mean 0 and variance 1, their dot product over d dimensions has variance d, so its typical size is √d. Dividing by √d puts the scores back at variance about 1. Without it, large scores make softmax almost one-hot, and its gradient nearly vanishes. This argument is given in the original 2017 paper.

</details>

## Where this leads

Attention mixes information *between* tokens. But a model needs more than mixing. It needs to process what it gathered, and to do that dozens of times in a row without training falling apart. Next we put attention into a full transformer block.
