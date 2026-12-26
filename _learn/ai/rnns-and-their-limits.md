---
last_modified_at: 2026-12-24
title: "Before transformers: recurrent networks and their limits"
seo_title: "Before transformers: recurrent networks and limits"
description: "How recurrent networks carry a hidden state, why they forget and train slowly, and what attention and state-space models changed."
track: ai
level: 4
order: 22
minutes: 8
last_reviewed: 2026-12-24
outcome: "By the end you can describe how an RNN processes a sequence, explain vanishing gradients with numbers, and say why transformers replaced recurrence for most language work."
prereq: "Lesson 14 on backpropagation, lesson 16 on healthy training, and lesson 21 on language models."
terms:
  - { t: "Recurrent neural network (RNN)", d: "A network that reads a sequence one step at a time and carries a hidden state forward, reusing the same weights at every step." }
  - { t: "Hidden state", d: "The vector an RNN passes from one step to the next. It is the network's only memory of what it has read." }
  - { t: "Vanishing gradient", d: "A gradient that shrinks towards zero as it is multiplied through many steps, so early inputs barely influence learning." }
  - { t: "LSTM (long short-term memory)", d: "An RNN variant with gates that decide what to keep, write and output, built to preserve information over longer spans." }
  - { t: "State-space model (SSM)", d: "A sequence model that updates a fixed-size state with a (mostly linear) rule, giving cost that grows linearly with sequence length. Mamba is a well-known example." }
mistake: "Believing an LSTM remembers everything it has read. Its memory is a fixed-size vector, so it must overwrite and compress. Long-range recall is better than a plain RNN, but still limited."
try_it:
  - "Run the NumPy loop below and watch the hidden state fade after the first input."
  - "Change the recurrent weight Wh from 0.5 to 0.9 and rerun. How many steps does it now take for the signal to fall below 0.1?"
  - "Set Wh to 1.5 and watch what happens. Is the hidden state bounded? Is the gradient?"
  - "Write down, in one sentence, why step 50 of an RNN cannot be computed before step 49."
  - "Sketch the seq2seq bottleneck: a 100-word sentence squeezed into one vector before decoding."
  - "Look at the Illustrated Transformer (jalammar.github.io/illustrated-transformer/) and find where it contrasts itself with RNNs."
quiz:
  - q: "An RNN's gradient is multiplied by roughly 0.9 at each step as it flows back through time. About what is it after 50 steps?"
    options:
      - "About 0.9"
      - "About 0.5"
      - "About 0.005"
      - "About 45"
    answer: 2
    why: "0.9 to the power 50 is about 0.005. Repeated multiplication by a number below 1 shrinks the signal exponentially, which is the vanishing gradient. If the factor were above 1 (for example 1.1), the gradient would explode instead."
  - q: "Why are RNNs slow to train on modern hardware compared with transformers?"
    options:
      - "They have far more parameters"
      - "They cannot use GPUs at all"
      - "They need labelled data"
      - "Each step needs the previous step's hidden state, so the steps along the sequence cannot run in parallel"
    answer: 3
    why: "Dependence on the previous hidden state forces sequential computation across time. RNNs can run on GPUs, and are usually smaller, so parameter count is not the issue."
  - q: "What problem did attention (Bahdanau et al., 2014) first fix in encoder-decoder RNNs?"
    options:
      - "The need for embeddings"
      - "Having to squeeze a whole input sentence into one fixed-size vector"
      - "Overfitting on small datasets"
      - "The cost of computing softmax"
    answer: 1
    why: "Attention let the decoder look back at all of the encoder's states instead of depending on a single summary vector. It did not remove the recurrence yet; that came with the transformer in 2017."
  - q: "What is a genuine advantage of an RNN or state-space model over a transformer at generation time?"
    options:
      - "Its memory per step stays a fixed size, rather than growing with the length of the text"
      - "It stores a perfect copy of the whole context"
      - "It is always more accurate"
      - "It needs no training"
    answer: 0
    why: "A fixed-size state means constant memory per generated token, whereas a transformer's cache grows with context length (lesson 30). The price is that older detail gets compressed or lost, so recurrent models are not automatically more accurate."
go_deeper:
  - { title: "Understanding LSTM Networks (Christopher Olah, 2015)", url: "https://colah.github.io/posts/2015-08-Understanding-LSTMs/", why: "the clearest diagrams of LSTM gates" }
  - { title: "Mamba: Linear-Time Sequence Modeling with Selective State Spaces (Gu and Dao, 2023)", url: "https://arxiv.org/abs/2312.00752", why: "the paper behind the best-known modern state-space model" }
  - { title: "Attention Is All You Need (Vaswani et al., 2017)", url: "https://arxiv.org/abs/1706.03762", why: "the paper that dropped recurrence" }
  - { title: "Next lesson: Generative models: autoencoders, GANs and diffusion", url: "/learn/ai/generative-models/" }
---
## The problem: reading one word at a time

A bigram model sees one token. A bag of words sees all of them but loses the order. Consider "The keys that I left on the kitchen table are missing." To get "are" right, the model must remember "keys" (plural) across seven intervening words.

The natural idea, from the 1980s and 1990s, is to read the sequence like a person does: one token at a time, keeping a running summary. That is a **recurrent neural network** (RNN). It was the standard approach to language, speech and time series for roughly two decades.

## The hidden state

At each step the network combines the new input with a summary of everything before it, and produces a new summary:

h<sub>t</sub> = tanh(W<sub>h</sub> · h<sub>t−1</sub> + W<sub>x</sub> · x<sub>t</sub> + b)

The vector h<sub>t</sub> is the **hidden state**. The weights W<sub>h</sub> and W<sub>x</sub> are the same at every step, which is what lets the network handle sequences of any length with a fixed number of parameters. To predict the next token, put a softmax layer on top of h<sub>t</sub>. Trained this way, the network is a language model (lesson 21) with, in principle, unlimited memory.

Here is the smallest possible case: one number for the state, W<sub>h</sub> = 0.5, W<sub>x</sub> = 1, and a single input of 1 followed by zeros.

```python
import numpy as np

Wh, Wx = 0.5, 1.0
h, grad = 0.0, 1.0
for t, x in enumerate([1, 0, 0, 0, 0, 0, 0, 0, 0, 0], start=1):
    h = np.tanh(Wh * h + Wx * x)
    if t > 1:
        grad *= Wh * (1 - h**2)     # d h_t / d h_(t-1), chained
    print(t, round(float(h), 4), f"{grad:.4f}")
```

| Step | Hidden state | Gradient of h<sub>t</sub> with respect to h<sub>1</sub> |
|---|---|---|
| 1 | 0.7616 | 1.0000 |
| 2 | 0.3634 | 0.4340 |
| 3 | 0.1797 | 0.2100 |
| 4 | 0.0896 | 0.1041 |
| 10 | 0.0014 | 0.0016 |

The input arrived at step 1, and by step 10 its trace in the state is 0.0014. The gradient column explains why learning struggles. When the network backpropagates through time (lesson 14, unrolled over the steps), the signal from step 10 back to step 1 has been multiplied nine times by a number below one, leaving 0.0016 of its strength. The loss at step 10 barely teaches the network anything about step 1.

<details markdown="1">
<summary>Predict first, then reveal: what if the factor per step were 0.9, or 1.1?</summary>

Over 50 steps, 0.9 to the power 50 is about 0.005, so the gradient vanishes. 1.1 to the power 50 is about 117, and over 100 steps it is nearly 14,000, so the gradient explodes. Only a factor very close to 1 survives, and training does not stay there on its own. Exploding gradients are tamed by gradient clipping (lesson 16). Vanishing ones need a change of architecture. Sepp Hochreiter (1991) and Yoshua Bengio and colleagues (1994) analysed this problem.

</details>

## LSTMs and gates

The **LSTM** (Hochreiter and Schmidhuber, 1997; the forget gate was added by Gers and colleagues in 1999 and 2000) changes the architecture. Alongside the hidden state it keeps a separate **cell state**, and the modern version learns three gates, each a layer with a sigmoid output between 0 and 1. A forget gate decides how much of the old cell state to keep, an input gate decides how much new information to write, and an output gate decides how much of the cell to expose. The crucial detail is that the cell state is updated mostly by addition and element-wise scaling, which gives the gradient a much straighter path back through time. It is the same idea as the residual connections of lesson 16: a highway for gradients. The GRU (Cho and colleagues, 2014) is a lighter variant with two gates.

LSTMs stretched useful memory from a handful of steps to hundreds. They powered much of speech recognition and machine translation in the 2010s. The memory is still a fixed-size vector, though. Everything the model wants to remember must fit in it, so something is always being overwritten.

## Two walls

**Wall one: training is sequential.** Step *t* needs the hidden state from step *t*−1. You cannot compute step 50 until step 49 is done, so you cannot spread a sequence across thousands of GPU cores. GPUs are built for large parallel matrix products, and an RNN wastes that. Training on web-scale text with this design was impractical.

**Wall two: the bottleneck.** In the translation models of 2014 (Sutskever and colleagues; Cho and colleagues), an encoder RNN read the source sentence and compressed it into one fixed-size vector, from which a decoder RNN wrote the translation. A 5-word sentence and a 100-word sentence had to squeeze through the same vector. Cho and colleagues showed that translation quality degraded rapidly as sentences grew longer.

Bahdanau, Cho and Bengio (2014) proposed a fix: let the decoder look back at every encoder state and take a weighted average of them, with weights learned for each output word. This is **attention**, and it worked well. In 2017, "Attention Is All You Need" (Vaswani and colleagues) asked what happens if you keep attention and delete the recurrence. The result, the transformer, lets every token look at every other token directly, and every position is computed in parallel. Level 5 builds it from the ground up.

## The modern revival: state-space models

Recurrence has a real advantage that attention lacks. A transformer's memory of the past, its key-value cache (lesson 30), grows with every token. A recurrent model's state is constant in size, so generating the millionth token costs the same as the tenth.

State-space models try to keep that advantage while fixing the training problem. They use update rules that are linear in the state, which lets training be done in parallel over the sequence, then switch to cheap step-by-step recurrence at generation time. Gu and colleagues' S4 (2021) and Gu and Dao's Mamba (2023) are the best-known examples. At the time of writing (December 2026), pure state-space models are an active research area and are mostly used inside hybrid designs that mix a few attention layers with recurrent or state-space layers, because attention remains better at exact recall from the context. Treat the details of this field as fast-moving.

## What to remember

- An RNN carries a hidden state through the sequence with shared weights.
- Gradients shrink (or blow up) exponentially with distance, so plain RNNs forget.
- LSTM gates give gradients a straighter path, but memory remains a fixed-size vector.
- Sequential steps are slow to train, and the one-vector bottleneck hurt long inputs. Attention removed both, and state-space models revive recurrence with a new trick.

So far every model in this level has been a **predictor**: given an input, output a label or the next token. The next lesson turns the problem around and asks how a network can create new images and sounds.
