---
last_modified_at: 2026-12-24
title: "Classification: logistic regression, softmax and cross-entropy"
seo_title: "Classification: logistic regression, softmax, cross-entropy"
description: "How a model turns a score into a probability with sigmoid or softmax, and why cross-entropy, not squared error, is the loss that trains classifiers."
track: ai
level: 2
order: 9
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can turn scores into probabilities with sigmoid and softmax, compute cross-entropy for a prediction by hand, and explain why it beats squared error for classification."
prereq: "Lessons 5 (probability, log, exp, softmax) and 7 and 8 (loss and gradient descent)."
terms:
  - { t: "Logit", d: "The raw score a model produces before it is turned into a probability. It can be any real number." }
  - { t: "Sigmoid", d: "The function 1 / (1 + e^−z) that squashes any number into a probability between 0 and 1." }
  - { t: "Softmax", d: "A function that turns a list of scores into probabilities that are positive and sum to 1." }
  - { t: "Decision threshold", d: "The probability above which you label an example positive. Often 0.5, but it is a choice." }
  - { t: "Cross-entropy", d: "The loss −log p, where p is the probability the model gave to the correct answer. Confident wrong answers cost a lot." }
  - { t: "Logistic regression", d: "A linear model followed by a sigmoid, trained with cross-entropy. Despite the name, it classifies." }
mistake: "Treating the predicted probability as the answer, or assuming 0.5 is the right threshold. A probability is a score you then act on, and the best cut-off depends on what each kind of mistake costs."
try_it:
  - "Compute sigmoid(0), sigmoid(2) and sigmoid(−2) with the code below and check the symmetry."
  - "Compute −log(p) for p = 0.9, 0.5, 0.1 and 0.01. How fast does the cost grow?"
  - "Run softmax on [2, 1, 0], then on [20, 10, 0]. What happens to the probabilities?"
  - "Train the numpy logistic regression and print its weights. Which feature does it rely on?"
  - "Change the threshold from 0.5 to 0.9 in the code and count how many predictions flip."
  - "Compare the gradient of cross-entropy and of squared error when the model is confidently wrong, as in the table."
quiz:
  - q: "A model gives the correct class a probability of 0.1. What is the cross-entropy loss for that example (natural log)?"
    options:
      - "About 0.105"
      - "About 0.9"
      - "About 2.303"
      - "About 0.1"
    answer: 2
    why: "Cross-entropy is −ln(0.1) ≈ 2.303. The 0.105 figure is what you get at p = 0.9, the confident correct case. The loss grows steeply as the probability of the right answer falls."
  - q: "Softmax is applied to scores [2, 1, 0]. Which statement is true of the output?"
    options:
      - "The three probabilities sum to 1, and the largest score gets the largest probability"
      - "Each probability is exactly the score divided by 3"
      - "The probabilities sum to 3, the number of classes"
      - "The class with the smallest score gets the largest probability"
    answer: 0
    why: "Softmax exponentiates then normalises, so outputs are positive and sum to 1, with the order preserved: about 0.665, 0.245, 0.090. Dividing scores by a constant would not give a valid distribution."
  - q: "Why is squared error a poor loss for training a classifier that outputs a sigmoid probability?"
    options:
      - "It cannot be computed for probabilities"
      - "It always gives a loss of zero"
      - "When the model is confidently wrong the gradient is tiny, so learning stalls exactly when it is most needed"
      - "It only works for regression with more than two classes"
    answer: 2
    why: "With a sigmoid, the squared-error gradient includes a factor p(1−p) that vanishes when the output saturates near 0 or 1. Cross-entropy cancels that factor and keeps a strong gradient. Squared error can be computed; it just trains badly."
  - q: "Your spam model outputs 0.55 for an email. You must decide spam or not. What is the best statement?"
    options:
      - "It is spam, because 0.55 is above 0.5, and the threshold is fixed by the maths"
      - "The threshold is a choice, and the right one depends on the cost of each kind of mistake"
      - "The model is broken, because good models give 0 or 1"
      - "Always pick the threshold that makes accuracy highest on the training data"
    answer: 1
    why: "The model gives a score. Labelling mail spam when it is not (losing a real message) usually costs more than letting one spam through, so you might demand 0.9. Picking the threshold on training data is also a mistake: choose it on validation data."
go_deeper:
  - { title: "Machine Learning Crash Course: Logistic regression and classification", url: "https://developers.google.com/machine-learning/crash-course/logistic-regression", why: "sigmoid, log loss and thresholds with interactive exercises" }
  - { title: "Dive into Deep Learning: Softmax regression", url: "https://d2l.ai/chapter_linear-classification/softmax-regression.html", why: "softmax and cross-entropy derived and coded from scratch" }
  - { title: "Next lesson: Overfitting, generalisation and regularisation", url: "/learn/ai/overfitting-and-regularisation/" }
---
## The problem: yes or no, but how sure?

A regression model answers "how much?". Many questions are "which one?": is this email spam, is this scan healthy, which of ten digits is this? These are **classification** problems.

A model still starts with numbers. A linear model computes a score `z = w·x + b`, which can be any real number. For a yes/no question we need a probability between 0 and 1. A function that does that squashing is the **sigmoid**.

## Sigmoid: one score to one probability

```text
sigmoid(z) = 1 / (1 + e^(−z))
```

| z | sigmoid(z) | Reading |
|---|---|---|
| −2 | 0.119 | probably not |
| 0 | 0.500 | coin flip |
| 2 | 0.881 | probably yes |

Large positive scores approach 1, large negative scores approach 0, and zero maps to exactly 0.5. A linear model plus a sigmoid is called **logistic regression**. It classifies, despite the name.

To turn the probability into a decision, pick a **threshold**: call it positive if `p ≥ 0.5`. That 0.5 is a convention. Lesson 11 shows why you will often change it.

## Softmax: many scores to many probabilities

With more than two classes the model produces one score per class (the **logits**), and **softmax** turns them into probabilities that sum to 1. You saw this in lesson 5. Exponentiate each score and divide by the total.

For logits `[2, 1, 0]`:

| Class | Logit | e^logit | Probability |
|---|---|---|---|
| A | 2 | 7.389 | 0.665 |
| B | 1 | 2.718 | 0.245 |
| C | 0 | 1.000 | 0.090 |
| Total | | 11.107 | 1.000 |

Softmax keeps the order, so the biggest score gets the biggest probability, but it exaggerates gaps. The same recipe on `[20, 10, 0]` gives almost all the probability to class A. Sigmoid is just softmax with two classes, one of whose scores is fixed at 0.

## Cross-entropy: the loss for probabilities

How should we score a predicted probability? We want a loss that is small when the model gave high probability to the correct answer, and huge when it gave the correct answer very low probability.

**Cross-entropy** does this with a single formula: **loss = −log(p of the correct class)**.

| Probability given to the correct answer | Loss −ln(p) | Reading |
|---|---|---|
| 0.9 | 0.105 | confident and right: tiny cost |
| 0.5 | 0.693 | unsure |
| 0.1 | 2.303 | confident and wrong: large cost |
| 0.01 | 4.605 | very confident and very wrong: larger still |

Look at the shape. Going from 0.9 to 0.5 costs 0.59. Going from 0.5 to 0.1 costs 1.61 more. The loss punishes confident mistakes hard. A model trained on it learns not just to be right but to be honest about uncertainty. For the logits above, if the true class is A the loss is 0.408, and if the true class is C it is 2.408.

(The log base only rescales the number. Deep learning libraries use the natural logarithm.)

<details markdown="1">
<summary>Predict first, then reveal: why not just use squared error?</summary>

Squared error works for regression, so it is tempting. Try it. Suppose the true label is 1 and the model's score is z = −4. Its probability is sigmoid(−4) = 0.018, so it is confidently wrong. How strongly does each loss push the score upwards? Here is the gradient of each loss with respect to `z`:

| Loss | Gradient at z = −4 (p = 0.018) | Gradient at z = −1 (p = 0.269) |
|---|---|---|
| Cross-entropy | −0.982 | −0.731 |
| Squared error | −0.035 | −0.287 |

With squared error, the gradient at the worst point is about 28 times weaker than with cross-entropy. The sigmoid is flat at its ends, and squared error inherits that flatness, so a confidently wrong model barely learns. Cross-entropy's gradient is simply `p − y`: the bigger the mistake, the bigger the push. That is why cross-entropy is the standard loss for classification, and why it has the same neat form for softmax.

</details>

## A complete tiny classifier

This numpy script trains logistic regression with gradient descent (lesson 8) on 200 points, where the label is 1 when the two features sum to a positive number. The gradient of the average cross-entropy is `X.T @ (p − y) / n`. It runs as written.

```python
import numpy as np

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

rng = np.random.default_rng(1)
X = rng.normal(size=(200, 2))
y = (X[:, 0] + X[:, 1] > 0).astype(float)

w, b = np.zeros(2), 0.0
for _ in range(500):
    p = sigmoid(X @ w + b)
    w -= 0.5 * X.T @ (p - y) / len(y)     # gradient of cross-entropy
    b -= 0.5 * (p - y).mean()

p = sigmoid(X @ w + b)
loss = -(y * np.log(p) + (1 - y) * np.log(1 - p)).mean()
print(w, b, loss, ((p > 0.5) == y).mean())
# w is about [5.42 5.64], b about -0.29, loss about 0.096, accuracy 0.99
```

The two weights come out roughly equal and positive, which matches how we made the labels. Accuracy of 0.99 is on the training data, so treat it as a sanity check, not a result.

## Reading the output

Softmax output is a probability distribution, but it is not always a *calibrated* one. A model that says 90% should be right about 90% of the time, and many models are over-confident. For decisions that matter, check calibration on validation data.

Cross-entropy shows up well beyond this lesson. A language model that predicts the next token (lesson 21) is a many-class classifier over the vocabulary, trained with exactly this loss. The numbers you computed above are the same ones used to train a chat model.

## Where this leads

You can now train a model on numbers and on categories, and you know what loss to use for each. But a model that fits the training data is not necessarily a model that works. Next, we look at what happens when it fits too well, and how to stop it.
