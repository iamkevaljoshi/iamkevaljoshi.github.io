---
last_modified_at: 2026-12-24
title: "Tensors and PyTorch: thinking in shapes"
description: "Tensors, dtype and device, broadcasting and the silent bug it causes, autograd and nn.Module, ending with a short MLP training skeleton for a laptop CPU."
track: ai
level: 3
order: 17
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can read and predict tensor shapes, spot a broadcasting bug, use autograd on a small expression, and write a minimal PyTorch model and training loop."
prereq: "Lessons 13 to 15 (layers, backprop, the training loop) and some Python."
terms:
  - { t: "Tensor", d: "A multi-dimensional array of numbers with a shape, a dtype and a device. A scalar, vector and matrix are tensors of 0, 1 and 2 dimensions." }
  - { t: "dtype", d: "The number format of a tensor's elements, such as float32, bfloat16 or int64." }
  - { t: "Broadcasting", d: "The rule that lets operations on tensors of different shapes stretch size-1 dimensions to match." }
  - { t: "Autograd", d: "PyTorch's automatic differentiation: it records operations on tensors that need gradients, then runs backprop on request." }
  - { t: "`nn.Module`", d: "PyTorch's base class for models. It holds parameters and defines a forward method." }
mistake: "Trusting a shape that 'looks right' because the code ran. Broadcasting will happily turn a mismatch into a bigger array instead of an error, and the loss is then silently wrong."
try_it:
  - "Install PyTorch from pytorch.org (the CPU build is fine) or open a free Colab notebook, which has it already."
  - "Create `torch.arange(6).reshape(2, 3)` and print its shape, dtype and `.T.shape`."
  - "Reproduce the broadcasting bug below, then fix it with `.squeeze()` or `.reshape(-1)`."
  - "Run the autograd example and confirm the gradient is -16, matching a hand calculation."
  - "Run the MLP skeleton. Print `sum(p.numel() for p in model.parameters())` and check it is 101,770."
  - "Add a `print(x.shape)` after each layer's output in forward to watch the shapes change."
quiz:
  - q: "You subtract a tensor of shape (3,) from a tensor of shape (3, 1). What is the result's shape?"
    options:
      - "(3,)"
      - "(3, 3)"
      - "(3, 1)"
      - "An error, because the shapes differ"
    answer: 1
    why: "Broadcasting aligns shapes from the right, then stretches size-1 dimensions. (3,) acts like (1, 3) and (3, 1) is stretched across it, giving every pairing. It does not raise an error, which is exactly the danger."
  - q: "Which dtype should the class labels be for `nn.CrossEntropyLoss` with integer class indices?"
    options:
      - "int64 (long), holding class numbers from 0 upwards"
      - "float32, to match the model output"
      - "bfloat16, to save memory"
      - "Any dtype, PyTorch converts silently"
    answer: 0
    why: "The loss expects integer class indices as int64 with logits of shape (batch, classes). Float class numbers raise an error or are interpreted differently."
  - q: "Why does `loss.backward()` need `requires_grad=True` on the parameters?"
    options:
      - "It makes tensors faster"
      - "It stores the tensor on the GPU"
      - "It tells autograd to record operations on that tensor so gradients can be computed for it"
      - "It sets the learning rate"
    answer: 2
    why: "Autograd only tracks tensors that need gradients. nn.Module parameters have it on by default, which is why you rarely set it by hand for models."
  - q: "An MLP has a final layer nn.Linear(128, 10). Should you add a softmax layer after it before passing the output to nn.CrossEntropyLoss?"
    options:
      - "Yes, the loss needs probabilities"
      - "Yes, otherwise the outputs could be negative"
      - "No, the loss applies log-softmax internally and expects raw scores (logits)"
      - "Only on the GPU"
    answer: 2
    why: "CrossEntropyLoss combines log-softmax and negative log-likelihood. Adding your own softmax applies it twice, which hurts training without raising an error."
go_deeper:
  - { title: "PyTorch tutorials: Learn the basics", url: "https://docs.pytorch.org/tutorials/beginner/basics/intro.html", why: "the official walkthrough of tensors, autograd and training" }
  - { title: "Dive into Deep Learning: Preliminaries", url: "https://d2l.ai/chapter_preliminaries/ndarray.html", why: "free book with runnable PyTorch code for every topic" }
  - { title: "Next lesson: Project: build a tiny autograd engine and train a network", url: "/learn/ai/project-micrograd/" }
---
## The problem: most deep learning bugs are shape bugs

You have a model, a loss and a loop. When something goes wrong in practice it is rarely calculus. It is a `(32, 1)` that should have been `(32,)`, a float where an integer belongs, or data on the wrong device. This lesson is about reading and controlling those three properties: shape, dtype and device.

## Tensors in one table

A **tensor** is an array of numbers with three properties you should always know.

| Property | Meaning | Example |
|---|---|---|
| `shape` | size along each dimension | `(32, 1, 28, 28)`: 32 grey images, each 28 by 28 |
| `dtype` | number format | `float32` (default for floats), `int64` (default for integers), `bfloat16` |
| `device` | where it lives | `cpu` or `cuda` (an NVIDIA GPU) |

```python
import torch

x = torch.arange(6).reshape(2, 3)    # tensor([[0, 1, 2], [3, 4, 5]])
print(x.shape, x.dtype, x.device)    # torch.Size([2, 3]) torch.int64 cpu
print(x.T.shape)                     # torch.Size([3, 2])
print(x.float().mean(dim=1))         # tensor([1., 4.])
```

Everything in this course so far, a vector, a weight matrix, a batch, is a tensor. Matrix multiplication needs the inner sizes to match: `(32, 784) @ (784, 128)` gives `(32, 128)`. Most shape errors are a violation of that rule, so say shapes out loud as you code.

Everything here runs on a plain laptop CPU. A GPU makes big models faster, but it is not needed to learn.

## Broadcasting, and the bug it hides

When shapes differ, PyTorch (and NumPy) line them up from the right. Two dimensions are compatible if they are equal or one of them is 1, and a size-1 dimension is stretched to match.

Say you predict three prices and want the mean absolute error:

```python
import numpy as np

prices = np.array([10., 20., 30.])        # shape (3,)
targets = np.array([[11.], [19.], [33.]]) # shape (3, 1)

err = prices - targets                    # you meant 3 errors
print(err.shape)                          # (3, 3)
print(np.abs(err).mean())                 # 9.89  <- wrong
print(np.abs(prices - targets.ravel()).mean())  # 1.67 <- right
```

No error, just a 3 by 3 grid pairing every price with every target, and a mean error six times too big. PyTorch behaves the same way. A famous version of this is passing predictions of shape `(batch, 1)` and labels of shape `(batch,)` to a loss. Defence: print shapes, assert them in key places, and be suspicious of any result that is bigger than the inputs.

<details markdown="1">
<summary>Predict first, then reveal: what shape comes out?</summary>

`(2, 1, 4) + (3, 1)` aligns as `(2, 1, 4)` against `(1, 3, 1)`. Compare dimension by dimension from the right: 4 against 1 gives 4, 1 against 3 gives 3, 2 against 1 gives 2. The result is `(2, 3, 4)`. If you had `(2, 5, 4) + (3, 1)`, the middle pair 5 against 3 is not equal and neither is 1, so you would get an error.

</details>

## Autograd: backprop for free

Lesson 14 did backprop by hand. PyTorch builds the graph as you compute and runs the backward pass for you. Reuse lesson 8's example: `w = 1`, `x = 2`, target 6.

```python
import torch

w = torch.tensor(1.0, requires_grad=True)   # track operations on w
x, target = 2.0, 6.0

loss = (w * x - target) ** 2                # (2 - 6)^2 = 16
loss.backward()                             # backprop
print(loss.item(), w.grad)                  # 16.0 tensor(-16.)
```

By hand: d/dw (wx − 6)² = 2(wx − 6)·x = 2 × (−4) × 2 = −16. The two agree. Gradients land in `.grad` and accumulate, which is why the loop zeroes them (lesson 15). To run a model without recording a graph, for inference or evaluation, wrap the code in `with torch.no_grad():`.

## `nn.Module`: models made of layers

A model is a class holding layers, with a `forward` method describing the computation. Parameters are registered automatically, so `model.parameters()` hands them to the optimiser.

## A 15-line MLP skeleton

This is lesson 13's 784 → 128 → 10 network, trained on a made-up batch so that it runs anywhere. Swap the random data for a real dataset later (`torchvision.datasets.MNIST` is the classic).

```python
import torch
from torch import nn

device = "cuda" if torch.cuda.is_available() else "cpu"

model = nn.Sequential(
    nn.Flatten(),                       # (B, 1, 28, 28) -> (B, 784)
    nn.Linear(784, 128), nn.ReLU(),     # -> (B, 128)
    nn.Linear(128, 10),                 # -> (B, 10) raw scores (logits)
).to(device)

x = torch.randn(32, 1, 28, 28, device=device)         # fake images
y = torch.randint(0, 10, (32,), device=device)        # fake labels, int64
loss_fn = nn.CrossEntropyLoss()                       # expects logits, not probabilities
optimiser = torch.optim.AdamW(model.parameters(), lr=1e-3)

for step in range(50):
    loss = loss_fn(model(x), y)                       # forward + loss
    optimiser.zero_grad(); loss.backward(); optimiser.step()
    if step % 10 == 0: print(step, round(loss.item(), 3))
```

Because the model keeps seeing the same 32 examples, the loss starts near 2.3 (chance for 10 classes, lesson 15) and falls steadily as it memorises them. In one run with PyTorch 2.2.2 on a CPU, the printed losses were about 2.36, 0.19, 0.01, 0.002 and 0.001 at steps 0, 10, 20, 30 and 40. The data is random, so yours will differ in detail. Memorising one batch is a standard smoke test: if a new model cannot do it, something is broken. The model has 101,770 parameters, the number we counted in lesson 13.

For a custom model, write a class instead of `Sequential`:

```python
class MLP(nn.Module):
    def __init__(self):
        super().__init__()
        self.fc1 = nn.Linear(784, 128)
        self.fc2 = nn.Linear(128, 10)

    def forward(self, x):
        x = x.flatten(1)                  # keep the batch dimension
        return self.fc2(torch.relu(self.fc1(x)))
```

Two details to remember. Call `model.train()` before training and `model.eval()` before evaluating, because layers such as dropout and BatchNorm behave differently in each. And give `CrossEntropyLoss` raw logits: it applies log-softmax internally.

## What you have now

You can follow a tensor from input to loss, and you know what PyTorch does on your behalf. Next you will build the engine underneath it, a scalar autograd in about a hundred lines of pure Python, and watch a network learn with nothing but arithmetic.
