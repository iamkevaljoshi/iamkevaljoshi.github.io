---
last_modified_at: 2026-12-24
title: "The training loop: batches, optimisers and learning rates"
seo_title: "The training loop: batches, optimisers, learning rates"
description: "The five-step loop that trains every neural network, plus mini-batches, momentum, Adam and AdamW, learning-rate schedules, and how to read a loss curve."
track: ai
level: 3
order: 15
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can write the training loop from memory, explain what momentum and Adam add to plain SGD, and diagnose a spiky, flat or diverging loss curve."
prereq: "Lesson 8 (gradient descent, mini-batches) and lesson 14 (backpropagation)."
terms:
  - { t: "Epoch", d: "One full pass through the training data." }
  - { t: "Batch (mini-batch)", d: "The small group of examples used to compute one gradient and make one update." }
  - { t: "Momentum", d: "An optimiser trick that keeps a running average of past gradients, so steps build speed in a consistent direction." }
  - { t: "Adam / AdamW", d: "An optimiser that scales each parameter's step by the recent size of its gradients. AdamW applies weight decay separately from that scaling." }
  - { t: "Learning-rate schedule", d: "A rule that changes the learning rate during training, commonly a warmup followed by a decay." }
mistake: "Forgetting to zero the gradients. In PyTorch, gradients accumulate between backward calls, so skipping the reset silently mixes old batches into every update."
try_it:
  - "Run the NumPy training loop below and note the loss after each epoch."
  - "Change the learning rate from 0.1 to 1.5. What does the loss do?"
  - "Change it to 0.001. How many epochs does it now need to reach a loss under 0.1?"
  - "Change the batch size from 100 to 10, then to 1000, and compare the smoothness of the loss."
  - "Compute by hand: with a constant gradient of 4 and momentum 0.9, what are the first three velocities?"
  - "Sketch three loss curves on paper (spiky, flat, diverging) and write one likely cause for each."
quiz:
  - q: "Which is the correct order of the five steps inside a PyTorch training loop?"
    options:
      - "Forward pass, backward, loss, step, zero grad"
      - "Zero grad, loss, forward pass, step, backward"
      - "Loss, forward pass, backward, zero grad, step"
      - "Forward pass, loss, zero grad, backward, step"
    answer: 3
    why: "You need predictions before a loss, a loss before gradients, and fresh (zeroed) gradients before backward adds to them. The optimiser step comes last. Zero grad may also come first in the loop, but it must precede backward."
  - q: "Training loss is flat from the very first step and never moves. Which cause is most likely?"
    options:
      - "Something is not connected: the optimiser step is missing, gradients are zero, or the learning rate is tiny"
      - "The batch size is too large"
      - "The learning rate is far too high"
      - "The model is overfitting"
    answer: 0
    why: "A loss that never moves means no useful updates are happening. A learning rate that is too high usually makes the loss jump or blow up instead. Overfitting needs the training loss to fall first."
  - q: "What does Adam do that plain SGD does not?"
    options:
      - "It gives each parameter its own step size, based on running averages of its gradient and squared gradient"
      - "It computes exact gradients over the whole dataset"
      - "It removes the need for any learning rate"
      - "It guarantees the global minimum"
    answer: 0
    why: "Adam normalises each parameter's step, so parameters with tiny gradients still move. It still needs a learning rate, and like all these methods it makes no global-minimum promise."
  - q: "Why do large models usually start with a learning-rate warmup?"
    options:
      - "Warmup makes each epoch faster"
      - "The final learning rate must be zero"
      - "Adam cannot run without it"
      - "Early gradients can be large and unreliable, so small first steps avoid wrecking the weights before training stabilises"
    answer: 3
    why: "At the start, weights are random and Adam's running averages are poorly estimated, so big steps can cause instability. Warmup is about stability, not speed."
go_deeper:
  - { title: "Karpathy: Neural Networks, Zero to Hero", url: "https://karpathy.ai/zero-to-hero.html", why: "watch these loops and optimisers built and debugged live" }
  - { title: "Dive into Deep Learning: Optimization algorithms", url: "https://d2l.ai/chapter_optimization/index.html", why: "derivations of momentum and Adam with code" }
  - { title: "Next lesson: Keeping training healthy: initialisation, normalisation and residual connections", url: "/learn/ai/healthy-training/" }
---
## The problem: you have gradients, now what?

Backprop (lesson 14) tells you the slope for every weight. To train a network you still need to decide how much data to look at per step, how big each step should be, and what to do with the slopes. All of that fits into one short loop.

## The five-line loop

Every neural network, from a 100-parameter toy to a frontier language model, trains with the same steps. In PyTorch (lesson 17):

```python
for x, y in loader:                  # one batch at a time
    pred = model(x)                  # 1. forward pass
    loss = loss_fn(pred, y)          # 2. loss
    optimiser.zero_grad()            # 3. zero grad
    loss.backward()                  # 4. backward (backprop)
    optimiser.step()                 # 5. step (update the weights)
```

Step 3 matters because PyTorch adds new gradients to whatever is already stored. Without the reset, you would be steering with the sum of every batch so far.

Here is the same loop in plain NumPy, fitting a line to 1,000 noisy points. Run it:

```python
import numpy as np

rng = np.random.default_rng(0)
X = rng.normal(size=(1000, 3))
true_w = np.array([2.0, -1.0, 0.5])
y = X @ true_w + 3 + 0.1 * rng.normal(size=1000)

w, b, lr = np.zeros(3), 0.0, 0.1
for epoch in range(5):
    idx = rng.permutation(len(X))                 # shuffle each epoch
    for i in range(0, len(X), 100):               # 10 batches of 100
        j = idx[i:i + 100]
        err = X[j] @ w + b - y[j]                 # forward
        loss = (err ** 2).mean()                  # loss
        gw, gb = 2 * X[j].T @ err / len(j), 2 * err.mean()   # backward, by hand
        w -= lr * gw; b -= lr * gb                # step
    print(epoch, round(loss, 4))
print(w.round(2), round(b, 2))
```

The loss drops from about 0.35 after the first epoch to under 0.01, and the learned weights land near (2, -1, 0.5) with bias near 3. The numbers printed are the loss on the last batch of each epoch, so they wobble a little.

## Epochs and batches

An **epoch** is one pass over all the data. A **batch** is the slice used for one update. With 1,000 examples and a batch of 100, one epoch means 10 updates. Small batches give noisy gradients but many updates. Large batches give smoother gradients and use hardware well, but each update costs more. In practice the batch size is mostly set by what fits in memory.

## Optimisers

The **optimiser** decides how to turn gradients into updates.

**SGD** (stochastic gradient descent): `w -= lr * g`. With a gradient of 4 and a learning rate of 0.1, every step moves 0.4.

**SGD with momentum** keeps a running velocity: `v = 0.9 * v + g`, then `w -= lr * v`. If the gradient stays at 4, the velocities are 4, 7.6, 10.84 and the steps are 0.40, 0.76, 1.08. Consistent directions build speed, while directions that flip sign cancel out. Think of a ball rolling downhill instead of a hiker stopping to think at every step.

**Adam** (Kingma and Ba, 2014) keeps two running averages per parameter: one of the gradient (the direction) and one of its square (the typical size). It divides the first by the square root of the second. The result is that every parameter takes a step of roughly the learning rate in size, whatever the raw gradient scale. With a gradient of 4 or a gradient of 0.04, the first Adam step at learning rate 0.1 is almost exactly 0.1. That is helpful in networks where different layers have gradients of very different sizes.

**AdamW** (Loshchilov and Hutter, 2017) fixes how weight decay interacts with Adam. Weight decay (lesson 10) shrinks weights a little every step. Inside plain Adam it gets scaled along with the gradient; AdamW applies it directly to the weights. At the time of writing (December 2026), AdamW is the usual default for training transformers, though other optimisers are active research.

| Optimiser | Remembers | Good for |
|---|---|---|
| SGD | nothing | simple problems, some vision training |
| SGD + momentum | past gradients | smoother, faster descent |
| Adam / AdamW | past gradients and their sizes | most deep learning, a good first choice |

## Learning-rate schedules

The learning rate is usually the most important setting. Too small and training crawls. Too large and the loss bounces or explodes. A common recipe has two parts:

- **Warmup**: start tiny and rise linearly to the peak over the first few hundred or thousand steps, so the early random-weight phase does not cause a blow-up.
- **Cosine decay**: after the peak, follow half a cosine wave down towards zero, taking big steps while exploring and small steps while settling.

For a peak of 3e-4, 100 warmup steps and 1,000 total: step 49 uses 1.5e-4, step 99 uses the peak 3e-4, step 550 (halfway through the decay) uses 1.5e-4, and the last step is about 1e-9.

## Reading a loss curve

| What you see | Likely cause |
|---|---|
| Smooth fall, then a plateau | Normal. Check validation loss before celebrating |
| Very noisy, spiky | Batch too small, learning rate a bit high, or bad data in some batches |
| Flat from step one | Optimiser step missing, gradients not flowing, learning rate far too low |
| Rises or becomes `nan` | Learning rate too high, or unstable numbers (lesson 16) |
| Train falls, validation rises | Overfitting (lesson 10) |

<details markdown="1">
<summary>Predict first, then reveal: your loss was 2.30 at step 0 for a 10-class problem and stays at 2.30</summary>

For ten classes guessed uniformly, cross-entropy is -log(1/10) = 2.303 (lesson 9). So a loss stuck at 2.30 means the network is predicting no better than chance. Start debugging at the plumbing: is `optimiser.step()` called, are the labels aligned with the inputs, is the learning rate sensible? Knowing the "chance" loss for your problem is a very useful sanity check, and a good first loss at step 0 should sit near it.

</details>

## What comes next

A loop and an optimiser are enough for a small network. Deep networks, though, can fail in quieter ways: signals shrinking to zero or growing without bound as they pass through many layers. The next lesson covers the fixes that make deep training reliable.
