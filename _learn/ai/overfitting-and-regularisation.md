---
last_modified_at: 2026-12-24
title: "Overfitting, generalisation and regularisation"
description: "Why a model can fit its training data perfectly and still fail on new data, how to spot it in train and validation curves, and the main ways to prevent it."
track: ai
level: 2
order: 10
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can diagnose underfitting and overfitting from train and validation loss, explain bias and variance in plain words, and choose between regularisation, early stopping, more data and cross-validation."
prereq: "Lesson 3 (train, validation and test) and lessons 7 and 8 (loss and gradient descent)."
terms:
  - { t: "Overfitting", d: "Fitting the noise and quirks of the training data so well that performance on new data gets worse." }
  - { t: "Underfitting", d: "A model too simple to capture the real pattern, so loss is high on training and validation data alike." }
  - { t: "Generalisation", d: "How well a model performs on data it has not seen. It is the thing you actually want." }
  - { t: "Regularisation", d: "Any technique that constrains a model so it cannot fit noise easily, such as an L2 penalty on the weights." }
  - { t: "Early stopping", d: "Halting training when validation loss stops improving, even though training loss still falls." }
  - { t: "Cross-validation", d: "Splitting the data into k parts and training k times, each time validating on a different part, to get a steadier estimate." }
mistake: "Tuning the model repeatedly against the test set. Each peek leaks a little of the test data into your choices, until the test score is an optimistic story rather than an honest estimate."
try_it:
  - "Run the code below and find the polynomial degree with the lowest validation error."
  - "Change the random seed and rerun. Does the best degree stay the same? How much does the degree-9 validation error move?"
  - "Increase the training set from 15 to 60 points. What happens to the degree-9 gap between train and validation?"
  - "Run the ridge section and find the penalty strength with the lowest validation error."
  - "Set the penalty very high (for example 100). Which problem do you get, and how can you tell?"
  - "Sketch the train and validation curves you would expect for a model trained for 100 epochs that starts to overfit at epoch 30."
quiz:
  - q: "Training loss is 0.02 and validation loss is 1.85. What is the most likely diagnosis?"
    options:
      - "Overfitting: the model has memorised the training data"
      - "Underfitting: the model is too simple"
      - "A healthy fit, because training loss is low"
      - "The validation set is too small to say anything at all"
    answer: 0
    why: "A large gap, low on training and high on validation, is the classic overfitting signature. Underfitting would show high loss on both. A low training loss alone proves nothing about new data."
  - q: "Adding an L2 penalty (weight decay) to a model does what?"
    options:
      - "Makes the model more flexible so it fits better"
      - "Removes outliers from the data"
      - "Discourages large weights, which usually gives a smoother function that overfits less"
      - "Guarantees lower training loss"
    answer: 2
    why: "L2 adds a cost for large weights, so the model prefers simpler, smoother fits. It usually raises training loss slightly in exchange for better validation loss. It makes the model more constrained, not more flexible."
  - q: "You have little data and want a reliable estimate of how a model will generalise. Which approach fits best?"
    options:
      - "Evaluate on the training data, because it is the largest set"
      - "Train once and keep adjusting settings until the test score looks good"
      - "Use a single validation set of 5 examples"
      - "k-fold cross-validation, averaging the score over several train/validation splits"
    answer: 3
    why: "Cross-validation uses every example for validation once and gives a steadier estimate when data is scarce. Training-set scores are optimistic, and tuning against the test set makes it dishonest."
  - q: "Both training loss and validation loss are high and similar. What is the best next move?"
    options:
      - "Add stronger regularisation"
      - "Use a more expressive model or better features"
      - "Stop training immediately (early stopping)"
      - "Shrink the training set"
    answer: 1
    why: "High loss on both means the model cannot capture the pattern yet: underfitting. Regularisation or early stopping would make it even more constrained. It needs more capacity or more informative features."
go_deeper:
  - { title: "Machine Learning Crash Course: Overfitting and regularisation", url: "https://developers.google.com/machine-learning/crash-course/overfitting", why: "clear plots of the generalisation gap and L1/L2 regularisation" }
  - { title: "Dive into Deep Learning: Generalization", url: "https://d2l.ai/chapter_linear-regression/generalization.html", why: "a careful treatment of overfitting, validation sets and weight decay" }
  - { title: "Next lesson: Metrics that don't lie, and baselines that are hard to beat", url: "/learn/ai/metrics-and-baselines/" }
---
## The problem: the student who memorised the answers

One student memorises last year's exam paper word for word. Another learns the subject. On last year's paper, the first scores 100 per cent. On this year's, she fails. The training score was perfect and told you nothing about the thing you cared about.

Machine learning has the same trap. A model with enough flexibility can fit not only the pattern in your data but also its noise: the quirks, typos and coincidences. That is **overfitting**. What you want is **generalisation**: good performance on data the model has never seen.

## Three fits to the same data

Take a smooth curve, `sin(3x)`, add noise, and sample 15 training points and 200 held-out validation points. Fit polynomials of increasing degree. A degree-1 polynomial is a straight line. A degree-12 polynomial has 13 parameters to fit 15 points, which gives it almost unlimited freedom.

| Polynomial degree | Train MSE | Validation MSE | Diagnosis |
|---|---|---|---|
| 1 | 0.152 | 0.367 | underfit: too simple, both high |
| 3 | 0.043 | 0.106 | good fit: both low, small gap |
| 9 | 0.023 | 1.853 | overfit: train low, validation much higher |
| 12 | 0.004 | 82.483 | badly overfit: wiggles wildly between points |

Training error only ever falls as the model gets more flexible. Validation error falls, then turns and climbs. The lowest point of the validation curve is where you want to be, and a model's **training** score cannot show you where that is. This is why lesson 3 insisted on a held-out set.

## Bias and variance in plain words

You may hear this trade-off called **bias and variance**. Here is what they mean without formulas.

- **Bias** is error from a model too simple to represent the truth. A line cannot bend, however much data you give it. High bias means underfitting.
- **Variance** is error from a model too sensitive to the particular sample it saw. Train it on a different 15 points and the degree-12 curve changes completely. High variance means overfitting.

Flexible models have low bias and high variance. Simple models have high bias and low variance. The skill is to find a middle. (Modern huge neural networks bend this picture in surprising ways, but the practical advice, measure on held-out data, holds.)

<details markdown="1">
<summary>Predict first, then reveal: you triple the training data. What happens to the degree-9 model?</summary>

Think about what makes degree 9 overfit: it has plenty of freedom and few points to pin it down. With 45 points instead of 15, the same freedom is constrained by three times as much evidence, so it can no longer chase noise as easily. The gap between train and validation shrinks, and validation error falls. Try it with the code below by raising the training size.

More data is the most reliable cure for overfitting. It is often also the most expensive one, which is why the other tools below exist.

</details>

## Tools against overfitting

**1. More (and better) data.** Described above. Also, **data augmentation** (for example, flipping or cropping images) creates extra variety cheaply.

**2. A simpler model.** Fewer parameters, lower degree, fewer features. The easiest fix if it still works.

**3. Regularisation.** Constrain the model without shrinking it. The most common form is an **L2 penalty**, also called weight decay or ridge regression (the two are equivalent for plain gradient descent, and lesson 15 shows where they differ with Adam): add the sum of the squared weights, scaled by a strength `λ`, to the loss.

```text
loss = data loss + λ × (w₁² + w₂² + …)
```

Large weights are what let a curve wiggle wildly, so penalising them gives smoother curves. With the degree-9 polynomial above, the validation error changes with `λ` like this:

| λ | Train MSE | Validation MSE |
|---|---|---|
| 0 | 0.023 | 1.853 |
| 0.001 | 0.032 | 0.176 |
| 0.1 | 0.059 | 0.144 |
| 1 | 0.138 | 0.336 |

A small penalty cut validation error more than tenfold, at the cost of a slightly higher training error. Too strong (`λ = 1`) and the model underfits again. `λ` is a hyperparameter you choose with validation data. A related penalty, L1, pushes some weights to exactly zero, which helps with feature selection.

**4. Early stopping.** Watch validation loss during training and stop when it stops improving, keeping the best checkpoint. In neural networks training loss keeps falling long after validation loss has turned, but validation loss starts rising once the model starts memorising.

**5. Dropout** (a preview of lesson 16). During training, randomly switch off a fraction of the neurons at each step. The network cannot lean on any one pathway, which acts like a regulariser.

**6. Cross-validation.** Not a cure but a better measurement. Split the data into k parts (say k = 5). Train five times, each time holding out a different fifth for validation, and average. Every point is validated once, and you also see how much the score varies. Use it when data is scarce. Keep a final test set outside the loop and touch it once.

## The experiment in code

This numpy script reproduces both tables. It runs as written (you may see a harmless numpy warning about a poorly conditioned fit at high degree).

```python
import numpy as np

rng = np.random.default_rng(0)

def make(n):
    x = rng.uniform(-1, 1, n)
    return x, np.sin(3 * x) + rng.normal(0, 0.3, n)

xt, yt = make(15)      # tiny training set
xv, yv = make(200)     # held-out validation set

for d in (1, 3, 9, 12):
    c = np.polyfit(xt, yt, d)
    tr = ((np.polyval(c, xt) - yt) ** 2).mean()
    va = ((np.polyval(c, xv) - yv) ** 2).mean()
    print(f"degree {d:2d}  train MSE {tr:.3f}  val MSE {va:.3f}")

# Ridge (L2) on degree 9: solve (A'A + lambda*I) w = A'y, no penalty on the bias
A, Av = np.vander(xt, 10, increasing=True), np.vander(xv, 10, increasing=True)
for lam in (0, 1e-3, 1e-1, 1):
    pen = lam * np.eye(10)
    pen[0, 0] = 0
    w = np.linalg.solve(A.T @ A + pen, A.T @ yt)
    print(f"lambda {lam:<6}  train {((A @ w - yt) ** 2).mean():.3f}"
          f"  val {((Av @ w - yv) ** 2).mean():.3f}")
```

Different library versions can shift the last digits, but the pattern is stable: validation error is U-shaped in flexibility, and a small penalty tames the degree-9 fit. The size of the blow-up is not stable. Seed 0 is the mildest case: with seeds 0 to 3 the degree-9 validation MSE came out at about 1.9, 9, 69,000 and 224,000. That instability is variance, and it is why you should change the seed and look.

## A rule you can use tomorrow

Always plot or print training and validation loss side by side. Both high: underfit, so add capacity or features. Training low, validation high: overfit, so add data, regularise or simplify. Both low and close: you are done. Keep the test set sealed until the end.

## Where this leads

You now know how to train a model and how to tell whether it generalises. But "validation loss" is not the number a business cares about. A fraud model can be 99 per cent accurate and useless. Next we look at the metrics that actually tell the truth, and the simple baselines your model must beat before it deserves any credit.
