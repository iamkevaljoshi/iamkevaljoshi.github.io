---
last_modified_at: 2026-12-24
title: "A model is a function with parameters"
description: "A model is a function with adjustable numbers called parameters. See a worked house-price example and the memory arithmetic for a 7-billion-parameter model."
track: ai
level: 1
order: 4
minutes: 8
last_reviewed: 2026-12-24
outcome: "By the end you can write a model as y = f(x; θ), tell parameters from hyperparameters, and estimate how much memory a model's weights need."
prereq: "Lessons 1 to 3."
terms:
  - { t: "Parameter (weight)", d: "A number inside the model that training adjusts. The model's learned knowledge lives in these." }
  - { t: "Hyperparameter", d: "A setting you choose before training, such as how long to train or how big the model is. Training does not change it." }
  - { t: "Training", d: "Adjusting the parameters so the model's predictions fit the labelled examples." }
  - { t: "Inference", d: "Using a trained model, with its parameters fixed, to make a prediction on new input." }
  - { t: "Loss", d: "A single number measuring how wrong the model's predictions are. Training tries to make it small." }
mistake: "Thinking a trained model stores its training examples and looks them up. It stores only the parameters, a fixed list of numbers, and computes every answer from them."
try_it:
  - "Run the numpy snippet below and change w and b. See how the prediction line moves."
  - "Pick a model size from a model card you know. Multiply its parameter count by 2 to get the fp16 memory in bytes."
  - "Repeat the sum for 4-bit weights (half a byte each). By how much does memory shrink?"
  - "For a spam filter, list two parameters and two hyperparameters."
  - "Explain in one sentence the difference between training and inference to a colleague."
quiz:
  - q: "In y = f(x; θ), what does θ stand for?"
    options:
      - "The input data"
      - "The prediction"
      - "The learning rate"
      - "The parameters that training adjusts"
    answer: 3
    why: "θ (theta) is the full set of learned numbers. The learning rate is a hyperparameter you set, which is the tempting confusion."
  - q: "Which of these is a hyperparameter?"
    options:
      - "The number of layers you decide the network will have"
      - "The weight on the 'size' feature after training"
      - "The bias term after training"
      - "The prediction for a new house"
    answer: 0
    why: "Hyperparameters are chosen by you before training. Weights and biases are learned. A prediction is the output, not a setting."
  - q: "A model is 7 billion parameters stored at 2 bytes each. About how much memory do the weights alone need?"
    options:
      - "About 3.5 GB"
      - "About 14 GB"
      - "About 28 GB"
      - "About 7 GB"
    answer: 1
    why: "7 billion × 2 bytes = 14 billion bytes, roughly 14 GB. 7 GB would be one byte per parameter (8-bit), and 3.5 GB would be 4-bit. Running the model needs extra memory beyond the weights."
  - q: "What changes the parameters of a model?"
    options:
      - "Inference, every time you ask it a question"
      - "Reading the user's prompt"
      - "Training, which adjusts them to reduce the loss"
      - "Nothing, they are written by hand"
    answer: 2
    why: "Training updates parameters. In ordinary inference they stay frozen, which is why a chat model does not learn from your conversation unless the system stores it elsewhere."
go_deeper:
  - { title: "Dive into Deep Learning: linear regression", url: "https://d2l.ai/chapter_linear-regression/index.html", why: "the same function with code and plots" }
  - { title: "When to use large or small language models", url: "/blog/2026/11/llm-vs-slm-when-to-use-large-or-small-language-models/", why: "model size and its practical cost" }
  - { title: "Next lesson: The maths you actually need", url: "/learn/ai/maths-you-actually-need/" }
---
## The problem: what is actually inside a model?

People talk about models as if they were mysterious. Open one up and you find something dull: a function, written as code, and a long list of numbers. The function stays the same forever. The numbers are what training changes.

If you can read `y = 3x + 2`, you can read every model in this course, from a house-price predictor to a language model with billions of numbers. The same shape just repeats at scale.

## The shape: y = f(x; θ)

Read it out loud: "y equals f of x, given theta."

- **x** is the input: the features of one example.
- **y** is the output: the model's prediction.
- **f** is the function: fixed code that turns x into y. You choose it, for example "multiply each feature by a weight and add them up".
- **θ** (theta) is the set of **parameters**: the numbers inside f that can be changed.

Training means searching for the θ that gives good predictions. Everything the model "knows" lives in θ.

## A worked example: pricing a flat

Take the simplest useful model, one feature and two parameters:

```
price = w × size + b
```

The weight `w` says how much each square metre adds. The bias `b` is the starting price when size is zero. Suppose training found `w = 3000` pounds per square metre and `b = 50,000`.

| size (m²) | calculation | predicted price |
|---|---|---|
| 60 | 3000 × 60 + 50,000 | 230,000 |
| 80 | 3000 × 80 + 50,000 | 290,000 |
| 100 | 3000 × 100 + 50,000 | 350,000 |

This is a complete model: a function and two parameters. In code it is three lines.

```python
import numpy as np

w, b = 3000.0, 50_000.0
size = np.array([60, 80, 100])
price = w * size + b
print(price)          # [230000. 290000. 350000.]
```

Add more features (bedrooms, distance to the station) and each gets its own weight. A neural network stacks many such weighted sums, with bends in between (Level 3). A language model is the same idea with billions of weights.

## Training, inference and the two kinds of setting

**Training** is the process of finding good parameters. Start with guesses, compare predictions with the labels, measure the error as a **loss**, and nudge θ so the loss falls. Repeat. The next lessons make this precise.

**Inference** is using the finished model. The parameters are frozen, and you just compute `f(x; θ)` for new inputs. Inference is cheap compared with training, and it is what happens each time you send a chat message.

Then there are settings that training does not touch, called **hyperparameters**. You pick them in advance.

| Parameters (learned) | Hyperparameters (chosen) |
|---|---|
| Weights and biases | Number of layers, model width |
| Changed by training | How long to train, how fast to learn |
| Count in the millions or billions | A handful of values |
| Example: w = 3000 | Example: train for 20 passes over the data |

You tune hyperparameters on the validation set from the last lesson.

## Counting parameters, counting memory

A model's size is its number of parameters. A "7B model" has seven billion numbers. Each number takes up space depending on its precision:

| Format | Bytes per parameter | 7 billion parameters |
|---|---|---|
| 32-bit float (fp32) | 4 | 28 GB |
| 16-bit float (fp16 or bf16) | 2 | 14 GB |
| 8-bit integer | 1 | 7 GB |
| 4-bit integer | 0.5 | 3.5 GB |

The sum is just parameters × bytes: 7,000,000,000 × 2 bytes = 14,000,000,000 bytes, about 14 GB (taking 1 GB as a billion bytes). That is the memory for the weights alone. Running the model also needs room for working data, so plan for more than the table says. This is why a 7B model fits on a good consumer graphics card at 16-bit or on a laptop at 4-bit, while a model with hundreds of billions of parameters needs a cluster. Level 5 returns to this when we look at compressing models.

<details markdown="1">
<summary>Predict first, then reveal: with w = 3000 and b = 50,000, what size flat is predicted to cost 500,000?</summary>

Solve 3000 × size + 50,000 = 500,000. Subtract 50,000 to get 450,000, then divide by 3000: size = 150 m². You ran the function backwards. Note that the model has no idea whether a 150 m² flat at that price exists. It simply applies the formula, which is a reminder that a model reports what the pattern in its data implies, not what is true.

</details>

## Why "just a function" is enough

It can feel too simple. How can a weighted sum recognise a face or write an essay? The answer is scale and stacking. One weighted sum draws a straight line. Thousands of them, arranged in layers with simple bends between, can approximate extremely complicated relationships, and training finds the weights without anyone describing the relationship. The function's shape is chosen by people, and its numbers are found by data. Keep that division in mind: choosing the shape is design, and finding the numbers is learning.

## Where this leads

You have the whole picture: data goes into a function, parameters make it fit, and training finds good parameters by shrinking a loss. To do that shrinking, we need three small tools: vectors to hold many numbers at once, slopes to know which way to nudge them, and probabilities to talk about uncertain predictions. The next lesson gives you exactly those, no more.
