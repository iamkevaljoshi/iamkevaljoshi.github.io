---
last_modified_at: 2026-12-24
title: "Neurons, layers and activation functions"
description: "What a neuron computes, why networks need non-linear activations, and how a forward pass through a small layered network works, with numbers you can check."
track: ai
level: 3
order: 13
minutes: 9
outcome: "By the end you can compute the forward pass of a small multi-layer network by hand, and explain why removing the activation functions collapses it to a single linear model."
prereq: "Lesson 4 (a model is a function with parameters) and lesson 5 (dot products and matrix times vector)."
terms:
  - { t: "Neuron", d: "A small function: a weighted sum of its inputs plus a bias, passed through an activation function." }
  - { t: "Layer", d: "A group of neurons that all read the same inputs. A whole layer is one matrix multiplication plus a bias vector." }
  - { t: "Activation function", d: "The non-linear function applied after the weighted sum, such as ReLU, tanh or GELU." }
  - { t: "Hidden layer", d: "Any layer between the input and the output. Its values are not data and not predictions." }
  - { t: "MLP (multi-layer perceptron)", d: "A network made only of fully connected layers stacked one after another." }
mistake: "Thinking more layers always means a more powerful model. Without activation functions, ten layers are mathematically identical to one."
try_it:
  - "Open playground.tensorflow.org and pick the spiral dataset."
  - "Set the activation to Linear, add two hidden layers of four neurons, and press play. Note the loss it settles at."
  - "Switch the activation to ReLU without changing anything else and train again. Compare the loss and the shape of the boundary."
  - "Reset, then try one hidden layer with two neurons versus eight neurons. What changes?"
  - "On paper, redo the worked forward pass below with the input (2, 1) instead of (1, 2)."
  - "Run the NumPy snippet in the lesson and change the weights to confirm that two linear layers equal one."
quiz:
  - q: "A network has five hidden layers and every activation function is the identity (it returns its input unchanged). What can it represent?"
    options:
      - "Any function, because it is deep"
      - "Only a single linear function of the inputs, plus a bias"
      - "Only functions with five inputs"
      - "Curves, but not straight lines"
    answer: 1
    why: "A matrix times a matrix is another matrix, so the layers merge into one. Depth only helps when something non-linear sits between the layers."
  - q: "Which description fits one layer of 128 neurons reading 784 inputs?"
    options:
      - "One weight and one bias, shared by all 128 neurons"
      - "784 separate networks, one per input"
      - "A 128 by 784 weight matrix, a bias vector of length 128, then an activation"
      - "A lookup table of 128 stored answers"
    answer: 2
    why: "Each neuron has its own 784 weights and one bias, so the layer has 784 x 128 + 128 = 100,480 parameters. Sharing a single weight would make every neuron identical."
  - q: "The universal approximation theorem says a wide enough network with one hidden layer can approximate any continuous function on a bounded range. What does it NOT tell you?"
    options:
      - "That non-linearity matters"
      - "That a good set of weights exists"
      - "That the network is a function"
      - "How to find those weights, how many neurons you need, or that the network will generalise"
    answer: 3
    why: "It is an existence result. It says nothing about training, size or behaviour on unseen data, which are the hard parts in practice."
  - q: "For the input (1, 2) in the worked example, why does the first hidden neuron output exactly 0?"
    options:
      - "Its weights are zero"
      - "ReLU always outputs 0 for the first neuron"
      - "Its weighted sum is negative (-1.5) and ReLU turns negatives into 0"
      - "The bias is too large"
    answer: 2
    why: "ReLU is max(0, z). The sum was -1.5, so the neuron is switched off for this input. It is not broken, it simply does not respond to this pattern."
go_deeper:
  - { title: "TensorFlow Playground", url: "https://playground.tensorflow.org", why: "watch layers and activations reshape a decision boundary" }
  - { title: "3Blue1Brown: Neural networks", url: "https://www.3blue1brown.com/topics/neural-networks", why: "the best visual introduction to neurons and layers" }
  - { title: "Next lesson: Backpropagation: the chain rule on a graph", url: "/learn/ai/backpropagation/" }
---
## The problem: a straight line is not enough

Lesson 7 fitted a line to data. A line works when the answer grows steadily with the input. Now imagine deciding whether a point sits inside a ring, or whether an email is spam from 5,000 word counts. No single weighted sum can draw those boundaries. You need a model that can bend.

A neural network gets that bending from one simple trick, repeated many times: take a weighted sum, then squash it with a non-linear function. This lesson builds the idea from one neuron up to a layered network.

## One neuron

A neuron takes inputs x₁ … xₙ and does three things:

1. Multiply each input by its own weight, and add them up.
2. Add a bias, a single number that shifts the result.
3. Pass the result through an **activation function**.

In symbols, `output = activation(w · x + b)`. You have met the first two steps already: that is the linear model from lesson 4. The activation is the new part.

## Why the activation matters

Take two linear layers, A then B. Applied to a vector v, you get B(Av). Matrix multiplication is associative, so this equals (BA)v, which is just one matrix. Run it:

```python
import numpy as np

A = np.array([[1, 2], [3, 4.]])
B = np.array([[0, 1], [1, -1.]])
v = np.array([1, 2.])

print(B @ (A @ v))   # two layers: [11. -6.]
print((B @ A) @ v)   # one layer:  [11. -6.]
```

Same answer. Stacking linear layers never gives you more than one linear layer. A non-linear function between them stops the collapse, and that is what lets depth add power.

Common choices, at the time of writing (December 2026):

| Function | Rule | Where you see it |
|---|---|---|
| ReLU (rectified linear unit) | `max(0, z)` | Default in many vision and general networks |
| tanh | squashes to between -1 and 1 | Older networks, recurrent networks, our project |
| GELU (Gaussian error linear unit) | a smooth cousin of ReLU | Transformer feed-forward blocks |
| SiLU / Swish and gated variants such as SwiGLU | smooth, often with a learned gate | Many recent language models |

For z = 1, tanh gives 0.762 and the sigmoid from lesson 9 gives 0.731. The details differ, but the job is the same: bend the line.

## From neurons to layers

A **layer** is many neurons reading the same inputs. Stack their weight vectors as rows of a matrix W and their biases into a vector b, and the whole layer is `activation(W @ x + b)`. A network is layers chained: the output of one is the input of the next. Layers between the input and output are **hidden layers**, because you never see their values in the data. A network built only from these fully connected layers is an **MLP** (multi-layer perceptron).

## Worked example: 2 inputs, 2 hidden neurons, 1 output

Use input x = (1, 2).

Hidden layer, with W₁ = [[0.5, -1.0], [1.0, 0.5]] and b₁ = (0, -1):

- z₁ = 0.5·1 + (-1.0)·2 + 0 = **-1.5**, so ReLU gives **0**.
- z₂ = 1.0·1 + 0.5·2 − 1 = **1.0**, so ReLU gives **1**.

Output layer, with w₂ = (2, -1) and b₂ = 0.5, no activation:

- y = 2·0 + (-1)·1 + 0.5 = **-0.5**.

```python
import numpy as np

x = np.array([1.0, 2.0])
W1 = np.array([[0.5, -1.0], [1.0, 0.5]]); b1 = np.array([0.0, -1.0])
w2 = np.array([2.0, -1.0]); b2 = 0.5

h = np.maximum(0, W1 @ x + b1)   # [0. 1.]
y = w2 @ h + b2                  # -0.5
print(h, y)
```

This network has 2·2 + 2 + 2 + 1 = **9 parameters**. A layer mapping 784 inputs (a 28 by 28 image) to 128 neurons has 784·128 + 128 = 100,480, and a 10-way output layer on top adds 128·10 + 10 = 1,290, so that small MLP has 101,770 in total. The parameter counts you will meet for large language models (lesson 4) come from exactly this arithmetic, repeated at scale.

<details markdown="1">
<summary>Predict first, then reveal: what if we feed in (2, 1) instead of (1, 2)?</summary>

Hidden sums: z₁ = 0.5·2 − 1.0·1 = 0 and z₂ = 1.0·2 + 0.5·1 − 1 = 1.5. ReLU gives (0, 1.5). Output: 2·0 − 1.5 + 0.5 = **-1.0**. Notice the first neuron sits exactly on the ReLU's corner. The output changed because the input changed, but only through the second neuron: the first one contributes nothing, again.

</details>

## What "universal approximation" does and does not say

A classic result (Cybenko 1989, Hornik 1989) says a network with one hidden layer, wide enough and with a suitable non-linear activation, can approximate any continuous function on a bounded range as closely as you like. That sounds like the end of the story. It is not. The theorem says a good set of weights exists. It does not say how many neurons you need (possibly astronomically many), how to find the weights, or that the network will work on data it has not seen. Depth, good training and good data are what make networks practical.

## Reading the shape of a network

People write MLPs as a list of sizes, for example 784 → 128 → 10. Read it as "784 numbers in, a hidden layer of 128 neurons, 10 numbers out". When you can see the sizes you can count the parameters and the memory they take (lesson 4), which is a habit worth building early.

The weights above were chosen by hand. A real network starts with small random weights and learns better ones. To learn, you need to know how the loss changes when each weight changes. That is the next lesson.
