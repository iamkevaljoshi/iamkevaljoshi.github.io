---
last_modified_at: 2026-12-24
title: "Backpropagation: the chain rule on a graph"
description: "How a network computes the slope of its loss with respect to every weight, by multiplying local derivatives backwards through a computational graph."
track: ai
level: 3
order: 14
minutes: 10
outcome: "By the end you can backpropagate through a small computational graph by hand, explain why backpropagation and the optimiser are separate jobs, and check any gradient with finite differences."
prereq: "Lesson 5 (derivative as a nudge, chain rule) and lesson 8 (gradient descent)."
terms:
  - { t: "Computational graph", d: "A diagram of the operations in a calculation, with one node per intermediate value and arrows showing what feeds what." }
  - { t: "Local derivative", d: "How much a node's output changes if one of its direct inputs changes, ignoring the rest of the graph." }
  - { t: "Upstream gradient", d: "The slope of the final loss with respect to a node's output, passed back from later nodes." }
  - { t: "Backpropagation", d: "The algorithm that computes the gradient of the loss with respect to every value in the graph, in one backward sweep." }
  - { t: "Gradient check", d: "Comparing a computed gradient with a finite-difference estimate to catch bugs." }
mistake: "Saying that backpropagation updates the weights. It only computes gradients. A separate step, the optimiser, uses them to change the weights."
try_it:
  - "Redo the worked example with a = 3, b = 2, c = -5 and write down the loss and all three gradients before running any code."
  - "Run the finite-difference snippet with your numbers and compare."
  - "Draw the graph for L = (a * b + a)² on paper. The variable a is used twice: what must you do with its two gradient contributions?"
  - "Compute the loss after one update with learning rate 0.01 and confirm it fell."
  - "Try a learning rate of 0.5 on the same example. What happens to the loss, and why?"
quiz:
  - q: "In the graph for L = (a * b + c)², what is dL/dc?"
    options:
      - "The same as dL/d(a*b + c), because addition passes the gradient straight through"
      - "b, because c is multiplied by b"
      - "Zero, because c is a constant"
      - "1, because c has a coefficient of 1 in the sum"
    answer: 0
    why: "The local derivative of a sum with respect to each term is 1, so the upstream gradient (2 x 4 = 8 in our example) goes to c unchanged. The answer '1' ignores the upstream gradient: you multiply local by upstream."
  - q: "Which statement about backpropagation is correct?"
    options:
      - "It changes the weights to reduce the loss"
      - "It runs the network forward on new data"
      - "It finds the global minimum of the loss"
      - "It computes the gradient of the loss with respect to each parameter, and the optimiser then applies an update"
    answer: 3
    why: "Backpropagation is only bookkeeping for derivatives. Updating weights is the optimiser's job, and neither guarantees a global minimum."
  - q: "A value is used in two places in the graph. How do its two gradient contributions combine?"
    options:
      - "They are multiplied"
      - "The larger one wins"
      - "They are added"
      - "Only the last one is kept"
    answer: 2
    why: "If changing a value affects the loss through two paths, the total effect is the sum of the effects. Multiplying or overwriting is a classic bug, which is why gradient code uses += rather than =."
  - q: "Your analytic gradient is 8.0 and the finite-difference estimate is 7.9999999. What do you conclude?"
    options:
      - "The gradient is almost certainly correct, because small differences are expected from the nudge size and floating point"
      - "There is a bug, because they are not identical"
      - "The finite difference is wrong, because it is only an approximation"
      - "The learning rate is too high"
    answer: 0
    why: "Finite differences use a small but non-zero nudge, so they match to a few significant figures at best. A bug usually shows up as a difference of the order of the gradient itself, not of 1e-7."
go_deeper:
  - { title: "Karpathy: The spelled-out intro to neural networks and backpropagation (micrograd)", url: "https://karpathy.ai/zero-to-hero.html", why: "the lecture this lesson and project 18 follow" }
  - { title: "micrograd on GitHub", url: "https://github.com/karpathy/micrograd", why: "about 100 lines of autograd engine" }
  - { title: "Next lesson: The training loop: batches, optimisers and learning rates", url: "/learn/ai/training-loop-and-optimisers/" }
---
## The problem: a million knobs, one question

A network has thousands, millions or billions of weights. Gradient descent (lesson 8) needs one thing for each: if I nudge this weight up a little, does the loss go up or down, and by how much? Estimating that by nudging each weight and re-running the network would need one extra forward pass per weight. With a billion weights, that is hopeless.

Backpropagation (usually shortened to backprop) gets every slope in roughly the cost of one extra pass. It works because a network is a chain of small steps, and the chain rule from lesson 5 says you can multiply slopes along a chain.

## The computational graph

Take a tiny calculation: `L = (a·b + c)²`. Break it into steps and give each result a name:

```text
d = a * b
e = d + c
L = e ** 2
```

Each name is a node, and the arrows are the data flow: a and b feed d, d and c feed e, e feeds L. This is a **computational graph**. A network is the same thing, just bigger.

## The one rule

Backprop sweeps from the loss back to the inputs. At each node it multiplies two things:

> gradient of the loss at this node's input = **local derivative** × **upstream gradient**

The local derivative is easy because each node is a tiny operation:

| Operation | Local derivatives |
|---|---|
| `x + y` | 1 with respect to x, and 1 with respect to y |
| `x * y` | y with respect to x, and x with respect to y |
| `x ** 2` | 2x |
| `tanh(x)` | 1 − tanh(x)² |
| `max(0, x)` (ReLU) | 1 if x > 0, otherwise 0 |

## Worked example

Let a = 2, b = -3, c = 10.

**Forward pass** (compute and remember every value):

- d = 2 × (-3) = -6
- e = -6 + 10 = 4
- L = 4² = **16**

**Backward pass**, starting from dL/dL = 1:

1. L = e², so local derivative 2e = 8. Gradient at e = 8 × 1 = **8**.
2. e = d + c, local derivatives 1 and 1. Gradient at d = 1 × 8 = **8**, gradient at c = 1 × 8 = **8**.
3. d = a × b. Gradient at a = b × 8 = -3 × 8 = **-24**. Gradient at b = a × 8 = 2 × 8 = **16**.

Read the signs. The slope for a is -24, so raising a lowers the loss. The slopes for b (+16) and c (+8) are positive, so lowering them lowers the loss. Check with the nudge from lesson 5:

```python
a, b, c = 2.0, -3.0, 10.0
f = lambda a, b, c: (a * b + c) ** 2
eps = 1e-6

print(f(a, b, c))                                         # 16.0
print((f(a + eps, b, c) - f(a - eps, b, c)) / (2 * eps))  # about -24
print((f(a, b + eps, c) - f(a, b - eps, c)) / (2 * eps))  # about 16
print((f(a, b, c + eps) - f(a, b, c - eps)) / (2 * eps))  # about 8
```

This is a **gradient check**, and it is the standard way to confirm that hand-written backprop code is right. Nudging both sides of the point (a "central" difference) is more accurate than nudging one side.

Now take one step of gradient descent with learning rate 0.01: a → 2 + 0.24 = 2.24, b → -3 − 0.16 = -3.16, c → 10 − 0.08 = 9.92. The new loss is (2.24 × -3.16 + 9.92)² = 2.8416² ≈ **8.07**, down from 16. Notice who did what: backprop produced the three gradients, and the update rule used them. Those are separate jobs.

<details markdown="1">
<summary>Predict first, then reveal: what if a is used twice?</summary>

Take `L = (a·b + a)²` with the same numbers. The variable a feeds two nodes, the product and the sum. Each path sends its own contribution back, and you **add** them. Here e = -6 + 2 = -4, so the gradient at e is 2 × -4 = -8. Through the product, a gets b × (-8) = 24. Through the sum, a gets 1 × (-8) = -8. Total: 24 + (-8) = **16**. If you had overwritten instead of adding, you would get the wrong slope and training would quietly go badly.

</details>

## Why it is cheap

Look at what happened: the backward pass visited each node once, doing a couple of multiplications. That is about the same work as the forward pass, whatever the number of weights. This is why training networks with billions of parameters is possible at all. The price is memory: the backward pass needs the values saved during the forward pass (here, a, b and e), so training uses much more memory than inference.

<details markdown="1">
<summary>Maths detail: why multiply local by upstream?</summary>

The chain rule says that if L depends on e, and e depends on d, then dL/dd = (dL/de) × (de/dd). The upstream gradient is dL/de, which backprop has already computed when it reaches d. The local derivative de/dd depends only on the operation at that node. That is why each node needs no knowledge of the rest of the graph.

</details>

## Deep networks are the same, longer

Nothing about the method changes when the graph has a million nodes. A neuron from lesson 13 is a few operations: multiply, add, activate. Each has a local derivative from the table. Libraries such as PyTorch build the graph as your code runs and call this **automatic differentiation**, or autograd (lesson 17). In the project you will build a small autograd engine yourself, and its gradients will match finite differences.

Backprop gives you the direction downhill for every weight. Next you need to turn that into a sensible training routine: how many examples per step, how big a step, and which update rule.
