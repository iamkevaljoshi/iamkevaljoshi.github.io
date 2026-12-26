---
last_modified_at: 2026-12-24
title: "The transformer, layer by layer"
description: "Follow a token through a GPT-style transformer: embeddings, position, attention and MLP blocks, residuals and norms, then logits. Count GPT-2 small."
track: ai
level: 5
order: 27
minutes: 10
outcome: "By the end you can sketch a decoder-only transformer from tokens to logits, and compute the parameter count of a small GPT from its configuration."
prereq: "Lessons 16 (residuals and LayerNorm), 25 (tokenisation) and 26 (attention)."
terms:
  - { t: "Residual stream", d: "The running vector for each token that every layer reads from and adds its output to." }
  - { t: "MLP block", d: "A two-layer feed-forward network applied to each token separately, usually expanding to four times the width and back." }
  - { t: "Pre-norm", d: "Applying layer normalisation before attention and before the MLP, inside the residual branch, rather than after." }
  - { t: "Logits", d: "The raw scores, one per vocabulary token, that the final layer produces before softmax." }
  - { t: "Decoder-only", d: "A transformer with a causal mask that predicts the next token. GPT-style chat models are decoder-only." }
mistake: "Picturing a transformer as one big attention layer. In a typical model, roughly two thirds of the block parameters sit in the MLPs, not in attention."
try_it:
  - "Run the parameter-counting code below and confirm it prints 124,439,808."
  - "Change n_layer to 24 and n_embd to 1024 (and n_head to 16). Predict the new total, then run it."
  - "Open bbycroft.net/llm and step through the small model. Find where the residual connection adds back in."
  - "Draw one block from memory: norm, attention, add, norm, MLP, add. Check against the diagram in the lesson text."
  - "List the three transformer shapes (encoder-only, encoder-decoder, decoder-only) and one task each suits."
quiz:
  - q: "What is the job of the residual connection around attention and the MLP?"
    options:
      - "It copies the input text to the output"
      - "It removes the need for normalisation"
      - "It lets the model look at future tokens"
      - "Each layer adds a correction to the token's vector instead of replacing it, which keeps gradients flowing through deep stacks"
    answer: 3
    why: "The stream carries information forward and each sub-layer adds to it. Residuals help training, as in lesson 16, but they do not replace normalisation and have nothing to do with future tokens."
  - q: "In a standard block, which part holds more parameters?"
    options:
      - "Attention, because it is the key innovation"
      - "The MLP, because it expands the width by four and back"
      - "They are always equal"
      - "The layer norms"
    answer: 1
    why: "Attention has about 4·d² weights and the MLP about 8·d². The tempting answer is attention because it is famous, but the feed-forward layers are larger."
  - q: "What does the final linear layer (the unembedding) produce?"
    options:
      - "A single predicted word"
      - "The attention weights"
      - "A new embedding table"
      - "One logit per vocabulary token, which softmax turns into next-token probabilities"
    answer: 3
    why: "The last vector for a position is projected to vocabulary size. Picking a word from those probabilities is a separate step (decoding), covered next."
  - q: "Why does a transformer need positional information added to its inputs?"
    options:
      - "Embeddings are too small"
      - "Positions are needed for the softmax"
      - "To make the model run on a GPU"
      - "Attention on its own treats the tokens as an unordered set, so order must be injected"
    answer: 3
    why: "Attention scores depend on content only. 'Dog bites man' and 'man bites dog' would look identical without position signals. Hardware is irrelevant."
go_deeper:
  - { title: "LLM Visualization (Brendan Bycroft)", url: "https://bbycroft.net/llm", why: "a 3D walk through every operation of a small GPT" }
  - { title: "Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762", why: "the original encoder-decoder transformer" }
  - { title: "Build a Large Language Model (From Scratch), code repository", url: "https://github.com/rasbt/LLMs-from-scratch", why: "a full, readable implementation to study" }
  - { title: "Next lesson: Decoding: temperature, top-k and top-p", url: "/learn/ai/decoding-and-sampling/" }
---
## The problem: stack it deep without breaking it

Attention gives tokens a way to share information. One layer is not enough to reason, any more than one function call is a program. GPT-style models stack the same block dozens of times. The block must be built so that stacking works: gradients must flow (lesson 16), and activations must stay in a sensible range.

## One token's journey

Follow a token through a **decoder-only** transformer, the design behind GPT-style chat models.

1. **Token ID** → look up a row in the embedding table. You now have a vector of size d (768 in GPT-2 small).
2. **Add position information** (more below).
3. **Repeat the block L times** (12 in GPT-2 small).
4. **Final norm**, then a linear layer to vocabulary size gives **logits**: one score per possible next token.

Each block looks like this:

```text
x  ->  x + Attention( Norm(x) )  ->  y
y  ->  y + MLP( Norm(y) )        ->  next x
```

This is **pre-norm**: normalise first, transform, then add the result back. The vector for each token is called the **residual stream**. Every layer reads it, computes something, and adds a small change. Early layers and late layers all write to the same stream. This is the residual idea from lesson 16, and it is why a 100-layer model can train at all.

**LayerNorm** (or its cheaper cousin RMSNorm) rescales each token's vector to a steady size. Unlike BatchNorm it does not depend on other items in the batch, which suits variable-length text.

## Attention moves, the MLP thinks

Attention mixes information *across* tokens. The **MLP** works on each token *alone*: expand from d to 4d, apply a nonlinearity such as GELU, then shrink back to d. Interpretability research suggests the MLPs store much of the model's learned knowledge, in a distributed way. Treat that as a working hypothesis, not a settled fact.

So the division of labour is: attention decides *what to bring in*, the MLP decides *what to do with it*.

## Where does position come from?

Attention alone ignores order. Two fixes:

- **Learned position embeddings.** A second table, indexed by position, added to the token embedding. GPT-2 did this, with a limit of 1,024 positions.
- **Rotary position embeddings (RoPE).** Instead of adding a vector, rotate the query and key vectors by an angle that depends on position. The dot product of two rotated vectors then depends on the *distance* between the tokens. Most recent open models use RoPE or a variant, partly because it extends to longer contexts more gracefully.

## Three shapes of transformer

| Shape | Sees | Typical use |
|---|---|---|
| Encoder-only | All tokens both ways | Classification, embeddings, search (BERT-style) |
| Encoder-decoder | Encoder reads input, decoder writes output | Translation, summarisation (the original 2017 design) |
| Decoder-only | Only earlier tokens (causal mask) | Text generation: GPT-style LLMs |

Decoder-only models dominate general-purpose language models because one simple objective, predicting the next token, covers almost every text task.

## Counting parameters: GPT-2 small

Parameters are the resource you pay for in memory (lesson 4). Count them from the configuration. GPT-2 small has vocabulary 50,257, context 1,024, width d = 768, 12 layers.

| Piece | Formula | Parameters |
|---|---|---|
| Token embeddings | 50,257 × 768 | 38,597,376 |
| Position embeddings | 1,024 × 768 | 786,432 |
| Attention per block | 768×2304 + 2304 (QKV) + 768×768 + 768 (output) | 2,362,368 |
| MLP per block | 768×3072 + 3072 + 3072×768 + 768 | 4,722,432 |
| Two LayerNorms per block | 2 × (2 × 768) | 3,072 |
| One block total | | 7,087,872 |
| 12 blocks | 12 × 7,087,872 | 85,054,464 |
| Final LayerNorm | 2 × 768 | 1,536 |
| **Total** | embeddings + blocks + final norm | **124,439,808** |

The output layer reuses the token embedding table (weight tying), so it adds no new parameters. That is the famous "124M". Note the MLP is about twice the size of attention in each block.

```python
vocab, ctx, d, layers = 50257, 1024, 768, 12

emb = vocab * d + ctx * d
attn = d * 3 * d + 3 * d + d * d + d
mlp = d * 4 * d + 4 * d + 4 * d * d + d
norms = 2 * (2 * d)
block = attn + mlp + norms
total = emb + layers * block + 2 * d

print(f"{block:,} per block, {total:,} total")
```

A useful shortcut for big models: ignoring small terms, each block has about 12·d² parameters, so a model has about 12 · L · d² plus embeddings.

<details markdown="1">
<summary>Predict first, then reveal: which is bigger in one block, attention or the MLP?</summary>

The MLP. Attention has four d×d matrices (query, key, value, output), about 4d². The MLP has d×4d and 4d×d, about 8d². In GPT-2 small that is 2.36 million against 4.72 million, a two to one ratio, which is why the 12·d² shortcut works.

</details>

<details markdown="1">
<summary>Maths detail: why d² grows so fast</summary>

Doubling the width d quadruples the parameters in every block, because every weight matrix is d by d (or a small multiple). Doubling the number of layers only doubles them. This is why width is the more expensive knob.

</details>

## Where this leads

The last step produced logits, a score for each of 50,257 possible next tokens. How do we turn those into one chosen token, and why does asking twice sometimes give different answers? That is decoding.
