---
last_modified_at: 2026-12-24
title: "Gradient descent: learning by walking downhill"
description: "How gradient descent adjusts parameters step by step to reduce loss, what the learning rate does, and how mini-batches make it practical."
track: ai
level: 2
order: 8
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can carry out two steps of gradient descent by hand, explain what happens when the learning rate is too small or too large, and describe stochastic and mini-batch variants."
prereq: "Lesson 5 (slopes as 'nudge the input') and lesson 7 (loss)."
terms:
  - { t: "Gradient", d: "The slope of the loss with respect to each parameter: it says which way, and how steeply, the loss rises." }
  - { t: "Gradient descent", d: "Repeatedly moving each parameter a small step against its gradient to reduce the loss." }
  - { t: "Learning rate", d: "The step size multiplier. A hyperparameter you choose; it is not learned." }
  - { t: "Epoch", d: "One full pass through the training data." }
  - { t: "Mini-batch", d: "A small random subset of the training data used to estimate the gradient for one step." }
  - { t: "Saddle point", d: "A place where the slope is zero but the loss goes up in some directions and down in others, so it is not a minimum." }
mistake: "Treating the learning rate as 'bigger is faster'. Past a certain size the steps overshoot the valley, the loss bounces or explodes, and training never settles."
try_it:
  - "Do the two hand steps in the lesson on paper with w=1, x=2, target 6 and learning rate 0.1."
  - "Repeat with a learning rate of 0.25 for four steps. What does w do?"
  - "Repeat with 0.3 for four steps. What does w do now?"
  - "Run the numpy code and print the loss every 50 steps instead of at four points."
  - "Change the learning rate in the code from 0.01 to 0.001 and see how far w gets in 500 steps."
  - "Change the code to use mini-batches of 10 points and compare the final w and b."
quiz:
  - q: "At a point on the loss curve the gradient is positive. In which direction should the parameter move to reduce the loss?"
    options:
      - "Up, in the direction of the gradient"
      - "Down, against the gradient"
      - "It should not move, because a positive gradient means a minimum"
      - "Randomly, because the sign carries no information"
    answer: 1
    why: "A positive gradient means loss rises as the parameter rises, so you decrease the parameter. Moving along the gradient would climb the hill. Only a gradient of zero signals a flat spot."
  - q: "Your loss goes 16, 90, 1,200, 31,000 over four steps. What is the most likely cause?"
    options:
      - "The learning rate is too small"
      - "The model has too few parameters"
      - "The data has too few rows"
      - "The learning rate is too large, so each step overshoots"
    answer: 3
    why: "A growing loss means each step overshoots the valley and lands higher up the other side. A learning rate that was too small would show a loss that falls, but very slowly."
  - q: "Why is mini-batch gradient descent the usual choice for large datasets?"
    options:
      - "Each step is cheap, and the noisy gradient is still close enough to the true direction"
      - "It gives the exact gradient, unlike full-batch descent"
      - "It guarantees finding the global minimum"
      - "It removes the need for a learning rate"
    answer: 0
    why: "A batch gives a noisy but unbiased estimate of the full gradient at a fraction of the cost, so you can take many more steps per epoch. It is an approximation, not exact, and it still needs a learning rate."
  - q: "In a model with millions of parameters, which problem is usually bigger than getting stuck in a bad local minimum?"
    options:
      - "Having no parameters to adjust"
      - "Gradients that are always exactly zero"
      - "Slow progress near flat regions and saddle points, and choosing the learning rate well"
      - "The loss having only one valley"
    answer: 2
    why: "In high dimensions a point where the slope is zero is more often a saddle than a true minimum, and plateaus slow progress. The common trouble is flat regions and a badly chosen step size, not trapping in bad minima. This is the usual empirical picture, not a theorem for every model."
go_deeper:
  - { title: "Machine Learning Crash Course: Gradient descent", url: "https://developers.google.com/machine-learning/crash-course/linear-regression/gradient-descent", why: "interactive plots of loss curves and learning rates" }
  - { title: "3Blue1Brown: Neural networks series, gradient descent chapter", url: "https://www.3blue1brown.com/lessons/gradient-descent", why: "the clearest visual of walking down a loss surface" }
  - { title: "Next lesson: Classification: logistic regression, softmax and cross-entropy", url: "/learn/ai/classification-and-cross-entropy/" }
---
## The problem: finding the bottom of a valley in fog

Imagine standing on a hillside in thick fog. You cannot see the valley, but you can feel which way the ground slopes under your feet. A sensible strategy: take a small step downhill, feel the slope again, and repeat. You will not need a map.

That is **gradient descent**. The hill is the loss from lesson 7. Your position is the set of parameters. The slope under your feet is the **gradient**: how much the loss changes if you nudge each parameter. You step the opposite way.

The update rule is one line:

```text
new parameter = old parameter − learning rate × gradient
```

The **learning rate** sets how big a step you take. You choose it. It is a hyperparameter, not something the model learns.

## Two steps by hand

Take the tiniest model there is: `ŷ = w·x`, with one parameter `w`. One example: input `x = 2`, target `y = 6`. Start with `w = 1`. Use squared error as the loss: `L = (ŷ − y)²`.

The gradient comes from the chain rule (lesson 5): `dL/dw = 2·(ŷ − y)·x`. Learning rate 0.1.

| Step | w | Prediction w·2 | Loss | Gradient 2·(ŷ − 6)·2 | New w = w − 0.1·grad |
|---|---|---|---|---|---|
| 1 | 1.00 | 2.0 | 16.00 | −16.0 | 2.60 |
| 2 | 2.60 | 5.2 | 0.64 | −3.2 | 2.92 |

The loss fell from 16 to 0.64 in one step, and `w` is heading for 3, the value where 3 × 2 = 6. Notice the steps shrink on their own. The gradient is steep far from the bottom and shallow near it, so you slow down as you arrive.

<details markdown="1">
<summary>Predict first, then reveal: what if the learning rate is 0.25, or 0.3?</summary>

Work it out from the same start. For this problem each step multiplies the distance from the answer (`w − 3`) by `1 − 8 × learning rate`.

- At 0.1 that factor is 0.2, so the distance shrinks fast: w goes 2.6, 2.92, 2.984, 2.997.
- At 0.25 the factor is −1. The step lands exactly as far on the other side, so w flips between 5 and 1 forever and never settles.
- At 0.3 the factor is −1.4. Each step overshoots by more than the last: w goes 5.8, −0.92, 8.49, −4.68, 13.76. The loss explodes.

At 0.01 the factor is 0.92, which is safe but slow: after six steps w is only 1.79.

</details>

So the learning rate has a sweet spot. Too small and training crawls. Too large and it bounces or diverges. When you see a loss that grows instead of falling, lower the learning rate first.

## The real thing in 15 lines

With real data you average the gradient over many examples and update two parameters, `w` and `b`. This numpy script fits `y = 2x + 1` plus noise. It runs as written.

```python
import numpy as np

rng = np.random.default_rng(0)
x = rng.uniform(0, 10, 100)
y = 2 * x + 1 + rng.normal(0, 1, 100)

w, b, lr = 0.0, 0.0, 0.01
for step in range(1, 501):
    err = (w * x + b) - y                 # prediction minus target
    w -= lr * 2 * (err * x).mean()        # gradient of MSE w.r.t. w
    b -= lr * 2 * err.mean()              # gradient of MSE w.r.t. b
    if step in (1, 10, 100, 500):
        print(f"step {step:3d}  w={w:.3f}  b={b:.3f}  mse={(err**2).mean():.3f}")

print(np.polyfit(x, y, 1))                # closed-form answer to compare
```

Output (the loss is measured just before each update):

```text
step   1  w=1.669  b=0.238  mse=178.502
step  10  w=2.081  b=0.324  mse=1.045
step 100  w=2.049  b=0.551  mse=0.986
step 500  w=1.997  b=0.922  mse=0.941
[1.9869275  0.99254002]
```

The slope settles quickly. The intercept `b` is still creeping towards 0.99 at step 500, because inputs near 5 on average make the loss much more sensitive to `w` than to `b`. This is a real effect: parameters with different sensitivities converge at different speeds, and it is one reason scaling inputs helps and one reason optimisers such as Adam (lesson 15) exist.

### Scale your inputs

The usual fix is to **standardise** each input feature before training: subtract its mean and divide by its standard deviation, so every feature has mean 0 and spread 1. With scikit-learn:

```python
from sklearn.preprocessing import StandardScaler

scaler = StandardScaler().fit(X_train)   # learn the mean and spread from training data only
X_train_s = scaler.transform(X_train)
X_test_s = scaler.transform(X_test)      # reuse the same numbers on the test set
```

Fit the scaler on the training split only, as lesson 3 warned: statistics from the test set would leak information. For a plain linear regression the predictions do not change, but the coefficients become comparable in size, and gradient descent converges faster and with a single learning rate that suits every feature.

## Stochastic and mini-batch

The code above uses all 100 examples for every step, called **full-batch** descent. With a billion examples one step would take forever.

The fix is to estimate the gradient from a small random subset:

- **Stochastic gradient descent (SGD)** in its pure form uses one example per step.
- **Mini-batch** descent uses a small group, often 32 to a few thousand examples.

A mini-batch gradient is noisy, but its average is the true gradient, so it points roughly the right way. You can take many cheap steps instead of a few expensive ones. The noise is even slightly helpful, because it jostles the parameters out of flat spots. One pass through all the data is an **epoch**. In practice, when people say "SGD" they almost always mean mini-batch.

## Valleys, saddles and the fear of local minima

On a one-dimensional curve, descent can stall in a small dip that is not the lowest point: a local minimum. Early on, people worried this would doom neural networks.

In practice, with millions of parameters, the usual picture is different. A point where the slope is zero in every direction is far more likely to be a **saddle** (up in some directions, down in others) than a true minimum, and there is usually a way off it. What hurts more is long flat plateaus and a badly chosen learning rate. This is the common empirical picture, not a guarantee, and the loss surface of a real network is not fully understood.

## Where this leads

You now have the engine: compute the gradient, step against it, repeat. For `y = w·x` we wrote the gradient by hand. For a network with a billion parameters that is impossible, so lesson 14 shows backpropagation, which computes every gradient automatically with the chain rule. First, though, we need a loss that suits yes-or-no questions rather than numbers. That is classification, and the loss is cross-entropy.
