---
last_modified_at: 2026-12-24
title: "Project: build a tiny autograd engine and train a network"
seo_title: "Project: build a tiny autograd engine and train a net"
description: "Build a scalar autograd engine in pure Python, check its gradients against finite differences, then train a small neural network on XOR with your own code."
track: ai
level: 3
order: 18
minutes: 25
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you have a working autograd engine and a small neural network in about 170 lines of pure Python, a passing gradient check, and a loss curve that you produced yourself."
prereq: "Lessons 13 to 17 of this level, and comfortable Python (classes and closures)."
terms:
  - { t: "Value", d: "The scalar wrapper in this project. It stores a number, its gradient, and a record of how it was computed." }
  - { t: "Topological order", d: "An ordering of graph nodes in which every node comes after the nodes it depends on." }
  - { t: "Gradient accumulation (+=)", d: "Adding each path's gradient contribution into a node, because one value can feed several operations." }
  - { t: "XOR", d: "A tiny classification task: output 1 when exactly one of two inputs is 1. No straight line separates its classes." }
mistake: "Writing self.grad = ... instead of self.grad += ... inside a backward function. It works until a value is used twice, then it silently produces wrong gradients. The finite-difference check catches it, but only if the checked loss reuses values, so the check sums over two examples."
try_it:
  - "Create a file called micrograd.py and paste in the three code parts below in order."
  - "Run python3 micrograd.py. Confirm that the gradient check passes and that the loss falls from about 1 to near 0."
  - "Break the engine on purpose: change `self.grad += other.data * out.grad` in Value.__mul__ to use `=` and rerun. Watch the gradient check fail, then restore it."
  - "Add a new operation to Value (for example exp, with local derivative equal to its own output) and extend the check to cover it."
  - "Change the network from [4, 1] to [2, 1] hidden units, and then to [8, 1]. Which sizes solve XOR reliably across different random seeds?"
  - "Stretch: replace the four XOR points with the two-moons dataset, using sklearn.datasets.make_moons, and train a [8, 8, 1] network."
  - "Write three sentences on what you saw: what the gradient check proved, how the loss behaved, and what surprised you."
quiz:
  - q: "In Value.backward(), why do we visit nodes in reverse topological order?"
    options:
      - "It is faster than any other order"
      - "So that every node's gradient is complete before it is passed on to its inputs"
      - "So that the forward pass is repeated in reverse"
      - "Because Python lists can only be read backwards"
    answer: 1
    why: "A node's gradient is the sum of contributions from every node that uses it. Those must all arrive before the node pushes its own gradient to its children. Speed is not the reason."
  - q: "What would happen if p.grad were not reset to 0 before each backward() in the training loop?"
    options:
      - "Nothing, because backward() overwrites the gradients"
      - "The loss would be computed incorrectly in the forward pass"
      - "Gradients from earlier steps would accumulate into the new ones, making updates wrong"
      - "The network would train faster"
    answer: 2
    why: "backward() adds into .grad, so old values stay. The forward pass does not read gradients, so the loss itself would look fine while the updates were wrong."
  - q: "The gradient check reports a worst difference of 3e-11. What does that tell you?"
    options:
      - "Your backward() matches the numerical slope for every parameter in that test, so the engine is very likely correct for those operations"
      - "Training will certainly succeed"
      - "The network is large enough for the task"
      - "The learning rate is correct"
    answer: 0
    why: "It validates gradients, nothing else. It does not say the model is big enough or the learning rate is good. It only covers the operations used in the test."
  - q: "Why can a tiny network with tanh hidden units learn XOR when a single neuron cannot?"
    options:
      - "tanh is a stronger optimiser"
      - "A single neuron has no bias"
      - "The hidden layer's non-linearity lets the network combine two bent features into a boundary no single line can draw"
      - "XOR has fewer data points than other tasks"
    answer: 2
    why: "One neuron draws one straight boundary, and XOR needs two. The non-linear hidden layer builds features that make the classes separable. The optimiser is the same either way."
go_deeper:
  - { title: "micrograd on GitHub", url: "https://github.com/karpathy/micrograd", why: "Andrej Karpathy's original, which this project follows closely" }
  - { title: "Karpathy: Neural Networks, Zero to Hero", url: "https://karpathy.ai/zero-to-hero.html", why: "the first lecture builds micrograd step by step" }
  - { title: "Next lesson: Embeddings: meaning as coordinates", url: "/learn/ai/embeddings/" }
---
## The brief

You will build the core of a deep learning library from scratch. It has no NumPy and no PyTorch, just Python numbers. By the end you will have an engine that records arithmetic, runs backpropagation (lesson 14), and trains a small neural network (lesson 13) with the loop from lesson 15.

This design comes from Andrej Karpathy's micrograd, and his lecture is well worth watching alongside. The code below is a compact version written for this course. It is not a copy, but the ideas and the "scalar Value" approach are his.

**Environment:** any computer with Python 3.10 or newer. Nothing to install. It runs in a few seconds, on a laptop CPU or a free Colab runtime. Save everything in one file, `micrograd.py`.

## Part 1: the engine

A `Value` holds a number and its gradient. Each operation creates a new `Value` that remembers its inputs and holds a small `_backward` function. That function knows the local derivative from lesson 14 and pushes `local x upstream` to its inputs.

```python
import math
import random


class Value:
    """A scalar that remembers how it was computed, so it can backpropagate."""

    def __init__(self, data, _children=(), _op=""):
        self.data = data
        self.grad = 0.0                      # dLoss/dthis, filled in by backward()
        self._backward = lambda: None        # pushes self.grad to the children
        self._prev = _children
        self._op = _op

    def __repr__(self):
        return f"Value(data={self.data:.4f}, grad={self.grad:.4f})"

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other), "+")

        def _backward():
            self.grad += out.grad            # d(a+b)/da = 1
            other.grad += out.grad           # d(a+b)/db = 1
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other), "*")

        def _backward():
            self.grad += other.data * out.grad   # d(a*b)/da = b
            other.grad += self.data * out.grad   # d(a*b)/db = a
        out._backward = _backward
        return out

    def __pow__(self, k):
        assert isinstance(k, (int, float))
        out = Value(self.data ** k, (self,), f"**{k}")

        def _backward():
            self.grad += k * self.data ** (k - 1) * out.grad
        out._backward = _backward
        return out

    def tanh(self):
        t = math.tanh(self.data)
        out = Value(t, (self,), "tanh")

        def _backward():
            self.grad += (1 - t * t) * out.grad
        out._backward = _backward
        return out

    def relu(self):
        out = Value(max(0.0, self.data), (self,), "relu")

        def _backward():
            self.grad += (out.data > 0) * out.grad
        out._backward = _backward
        return out

    def backward(self):
        order, seen = [], set()

        def visit(v):                        # topological order: children first
            if v not in seen:
                seen.add(v)
                for child in v._prev:
                    visit(child)
                order.append(v)
        visit(self)

        self.grad = 1.0                      # dL/dL = 1
        for v in reversed(order):
            v._backward()

    def __neg__(self):
        return self * -1

    def __radd__(self, other):
        return self + other

    def __sub__(self, other):
        return self + (-other)

    def __rsub__(self, other):
        return other + (-self)

    def __rmul__(self, other):
        return self * other
```

Three things to notice. First, each `_backward` uses `+=`, so a value used in several places collects every contribution. Second, `backward()` first sorts the graph so that each node comes after the nodes it depends on, then walks that list in reverse, so a node's gradient is complete before it is passed on. Third, subtraction, negation and the reflected operators (`__radd__` and friends) are built from addition and multiplication, so they need no derivatives of their own. Division is not implemented: use `** -1` when you need it.

## Part 2: neurons and a network

A neuron is the weighted sum, bias and activation from lesson 13, written with `Value` objects. The weights start small and random, scaled by `1/sqrt(n_in)` as in lesson 16. The last layer is left linear so the output can be any number.

```python
class Neuron:
    def __init__(self, n_in, act="tanh"):
        self.w = [Value(random.uniform(-1, 1) / math.sqrt(n_in)) for _ in range(n_in)]
        self.b = Value(0.0)
        self.act = act

    def __call__(self, x):
        z = sum((wi * xi for wi, xi in zip(self.w, x)), self.b)
        return z.tanh() if self.act == "tanh" else z.relu() if self.act == "relu" else z

    def parameters(self):
        return self.w + [self.b]


class MLP:
    def __init__(self, n_in, sizes):
        dims = [n_in] + sizes
        self.layers = [
            [Neuron(dims[i], "linear" if i == len(sizes) - 1 else "tanh") for _ in range(dims[i + 1])]
            for i in range(len(sizes))
        ]

    def __call__(self, x):
        for layer in self.layers:
            x = [neuron(x) for neuron in layer]
        return x[0] if len(x) == 1 else x

    def parameters(self):
        return [p for layer in self.layers for n in layer for p in n.parameters()]
```

## Part 3: check the gradients, then train

First the safety net. For every parameter, `check_gradients` compares your `backward()` result with the central finite difference from lesson 14. Then `train` fits XOR: four inputs, targets of -1 and 1, mean squared error, plain gradient descent with learning rate 0.2.

```python
def check_gradients(eps=1e-5):
    """Compare backward() with a finite-difference estimate for every parameter."""
    random.seed(0)                           # make the check repeatable
    model = MLP(2, [3, 1])
    # Two examples, summed: every parameter is now used more than once,
    # which is the situation where += and = give different gradients.
    data = [([0.5, -1.0], 1.0), ([-0.3, 0.8], -1.0)]

    def loss():
        return sum((model(x) - y) ** 2 for x, y in data)

    model_loss = loss()
    for p in model.parameters():
        p.grad = 0.0
    model_loss.backward()
    worst = 0.0
    for p in model.parameters():
        analytic = p.grad
        old = p.data
        p.data = old + eps
        up = loss().data
        p.data = old - eps
        down = loss().data
        p.data = old
        numeric = (up - down) / (2 * eps)
        worst = max(worst, abs(analytic - numeric))
    print(f"gradient check: worst difference {worst:.2e}")
    assert worst < 1e-6


def train():
    random.seed(1)
    xs = [[0.0, 0.0], [0.0, 1.0], [1.0, 0.0], [1.0, 1.0]]
    ys = [-1.0, 1.0, 1.0, -1.0]              # XOR: not solvable by a straight line
    model = MLP(2, [4, 1])
    print("parameters:", len(model.parameters()))
    for step in range(201):
        loss = sum((model(x) - y) ** 2 for x, y in zip(xs, ys)) * (1 / len(xs))
        for p in model.parameters():
            p.grad = 0.0                     # zero grad
        loss.backward()                      # backward
        for p in model.parameters():
            p.data -= 0.2 * p.grad           # step
        if step % 40 == 0:
            print(f"step {step:3d}  loss {loss.data:.4f}")
    for x, y in zip(xs, ys):
        print(x, "target", y, "prediction", round(model(x).data, 3))


if __name__ == "__main__":
    check_gradients()
    train()
```

Run it with `python3 micrograd.py`. The numbers below are from a run on Python 3. The check seeds itself with `random.seed(0)` and training uses `random.seed(1)`:

```text
gradient check: worst difference 4.40e-11
parameters: 17
step   0  loss 1.0045
step  40  loss 0.6462
step  80  loss 0.0037
step 120  loss 0.0000
...
[0.0, 0.0] target -1.0 prediction -1.0
[0.0, 1.0] target 1.0 prediction 1.0
[1.0, 0.0] target 1.0 prediction 1.0
[1.0, 1.0] target -1.0 prediction -1.0
```

Your exact digits may differ on another Python version or if you change the seed, but three things should hold: the gradient check passes with a difference around 1e-8 or smaller, the loss falls from about 1 to close to 0, and the four predictions land near their targets.

## What to look for

- **The loss sits near 1 for a while, then drops.** At the start the network predicts values near 0, and the mean squared error against targets of ±1 is about 1. The plateau is the network finding a direction before the hidden units specialise.
- **The 17 parameters.** Hidden layer: 4 neurons x (2 weights + 1 bias) = 12. Output: 1 x (4 + 1) = 5. Total 17. Count your own network the same way.
- **Seeds matter.** Tiny networks can land in poor spots. Try `random.seed(2)`, `3`, `4` and see whether the loss still reaches near zero.

## Experiments

1. **Break the engine.** In `__mul__`, change `self.grad += other.data * out.grad` to `self.grad = other.data * out.grad` and rerun. The check should now fail, because the loss sums over two examples and each weight is used twice. Do not change the `other.grad` line: in this network `other` is usually an input constant, so that change goes unnoticed. Then comment out the check and try the XOR demo anyway: the loss wanders around 1 instead of falling to zero. Silent gradient bugs are why the check exists.
2. **Add `exp`.** Its local derivative is its own output. Write it, then add it to a test expression and check it.
3. **Change the learning rate** to 1.0, then 0.01, and describe each loss curve using lesson 15's table.
4. **Two moons (stretch).** `sklearn.datasets.make_moons(n_samples=50, noise=0.1)` returns arrays `X` and `y` with labels 0 and 1. Convert labels with `2 * y - 1`, turn each row of `X` into a list, and use an `MLP(2, [8, 8, 1])`. Pure-Python scalars are slow, so keep the dataset small and expect each run to take a minute or two. Compare the training accuracy with a straight-line baseline from lesson 9.

## What good looks like

- The gradient check passes, and you can explain why `+=` is essential.
- You can point to the five lines of the training loop in `train` and name each step.
- Loss falls from about 1 to near 0 on XOR, and you can say why one neuron could not do it.
- You tried at least one experiment and wrote down what changed.
- You can explain why this takes seconds for 17 parameters and why real libraries use tensors instead of scalars.

<details markdown="1">
<summary>Stretch question: why is this engine so slow compared with PyTorch?</summary>

Every number is a separate Python object with its own closure, and every operation is a Python function call. PyTorch stores whole tensors as contiguous blocks of memory and runs one optimised routine per operation, on a CPU or GPU. The algorithm is identical, since it still records a graph and sweeps it backwards. Only the granularity changes, from one number per node to millions of numbers per node.

</details>

## Where this leads

You now understand the machinery under every framework: a graph, local derivatives and one backward sweep. Level 4 moves from this toy to how networks represent real things. First stop is embeddings, which turn words into coordinates a network like this can work with.
