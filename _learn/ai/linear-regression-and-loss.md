---
last_modified_at: 2026-12-24
title: "Linear regression and loss"
description: "Fit a straight line to data, measure the error with a loss function, and see why mean squared error and mean absolute error treat outliers differently."
track: ai
level: 2
order: 7
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can compute residuals, MSE and MAE by hand for a small dataset, and explain why a loss function is what turns 'fit the data' into something a computer can optimise."
prereq: "Lessons 4 and 5: a model as a function with parameters, and the idea of a slope."
terms:
  - { t: "Linear regression", d: "A model that predicts a number as a weighted sum of its inputs plus a bias, such as prediction = w·x + b." }
  - { t: "Residual", d: "The gap between the true value and the prediction for one example: residual = y − ŷ." }
  - { t: "Loss function", d: "A single number that says how wrong the model is on the data. Training means making it smaller." }
  - { t: "MSE (mean squared error)", d: "The average of the squared residuals. It punishes large errors much more than small ones." }
  - { t: "MAE (mean absolute error)", d: "The average of the absolute residuals. It is in the same units as the target and treats every unit of error equally." }
  - { t: "Closed-form solution", d: "A formula that gives the best parameters directly, without searching step by step." }
mistake: "Judging a fit by eye, or only by the loss on the data it was trained on. A small training loss tells you the line follows the points you showed it, not that it will predict new ones."
try_it:
  - "Run the code below and confirm that residuals, MSE and MAE match the table."
  - "Change the middle point from 4 to 8. Which of MSE and MAE moves more?"
  - "Change the line from y = 2x to y = 3x and recompute both losses. Which line is better?"
  - "Replace the last target (9) with 30 and compare MSE with MAE again."
  - "Print the best-fit line from np.polyfit and check its MSE is lower than any line you tried by hand."
  - "Add a fourth point of your own and refit. How much do the slope and intercept move?"
quiz:
  - q: "A model predicts 10 and the true value is 7. What is the residual as defined in this lesson (y − ŷ)?"
    options:
      - "3"
      - "−3"
      - "9"
      - "−9"
    answer: 1
    why: "Residual is true minus predicted: 7 − 10 = −3. The sign says the model overshot. 9 is the squared error, which is what MSE uses, not the residual itself."
  - q: "Your data has one wildly wrong target value (a typo). Which loss will let it pull the fitted line furthest?"
    options:
      - "MAE, because it adds up every error"
      - "Neither, because a line cannot be pulled"
      - "They react identically to outliers"
      - "MSE, because squaring makes a big error count for much more"
    answer: 3
    why: "Squaring a residual of 20 gives 400, while a residual of 2 gives 4. One outlier can dominate MSE. MAE grows only in proportion to the error, so it is more robust. MAE does add errors up, but it does not square them."
  - q: "A closed-form solution for linear regression exists. Why does this course still teach gradient descent for it?"
    options:
      - "Because the closed form is usually wrong"
      - "Because gradient descent is the same method that trains neural networks, which have no closed form"
      - "Because gradient descent is always faster for lines"
      - "Because closed forms only work with one input"
    answer: 1
    why: "For plain linear regression the formula is exact and fast. Neural networks have no such formula, so the step-by-step method is the one that carries over. Gradient descent is not faster for a line, and the closed form handles many inputs fine."
  - q: "Two lines have the same MSE on the training data. What does that tell you about how well they will predict new data?"
    options:
      - "They will predict new data equally well"
      - "The simpler line will always be worse"
      - "Nothing certain, because training loss does not measure generalisation"
      - "The line with the larger slope will be better"
    answer: 2
    why: "Loss on the data you trained on only measures fit to those points. You need held-out data, as in lesson 3, to judge new predictions. Equal training loss does not imply equal performance on unseen examples."
go_deeper:
  - { title: "Machine Learning Crash Course: Linear regression", url: "https://developers.google.com/machine-learning/crash-course", why: "short, visual treatment of the same ideas, including loss" }
  - { title: "Dive into Deep Learning: Linear regression", url: "https://d2l.ai/chapter_linear-regression/index.html", why: "the same model derived and coded from scratch, with the closed form" }
  - { title: "Next lesson: Gradient descent: learning by walking downhill", url: "/learn/ai/gradient-descent/" }
---
## The problem: draw the best line through the dots

You have three flats. Size in hundreds of square metres, and price in tens of thousands: (1, 3), (2, 4) and (3, 9). You want a rule that predicts the price of a fourth flat. The simplest rule you could write is a straight line.

That is **linear regression**: predict a number as a weighted sum of the inputs plus a bias. With one input, the model is `ŷ = w·x + b`, where `w` is the slope, `b` is the intercept and the hat on `ŷ` means "predicted". You met this in lesson 4 as `price = w·size + b`. Now the question is how to choose `w` and `b`.

## Residuals: how wrong is one prediction?

Try a guess: `ŷ = 2x`, so `w = 2` and `b = 0`. For each point, the **residual** is the true value minus the prediction.

| x | True y | Predicted ŷ | Residual y − ŷ | Squared | Absolute |
|---|---|---|---|---|---|
| 1 | 3 | 2 | 1 | 1 | 1 |
| 2 | 4 | 4 | 0 | 0 | 0 |
| 3 | 9 | 6 | 3 | 9 | 3 |

Residuals can be positive or negative, so adding them up would let errors cancel. We need a version that is always positive.

## Two losses

A **loss function** squashes all the residuals into one number. Two common choices:

- **MSE**, mean squared error: the average of the squares. Here (1 + 0 + 9) / 3 = **3.33**.
- **MAE**, mean absolute error: the average of the absolute values. Here (1 + 0 + 3) / 3 = **1.33**.

Both are zero only when every prediction is exact. Training a regression model means searching for the `w` and `b` that make the loss as small as possible.

The difference is how they treat big mistakes. Squaring makes a residual of 3 count nine times as much as a residual of 1. Change the last target from 9 to 30 (a typo, say) and the residual becomes 24. MSE jumps to **192.3** while MAE rises to only **8.3**. MSE says "fix the worst error first". MAE says "every unit of error matters the same".

Which should you use? MSE is smooth and easy to optimise, and it is the default. If your data has outliers you do not want to chase, MAE (or a hybrid such as Huber loss) is safer. The choice of loss is a statement about what you care about.

<details markdown="1">
<summary>Predict first, then reveal: is y = 2x the best line?</summary>

Think about the three points. The line `y = 2x` is too low at the third point and exactly right at the second. Could a different slope and an intercept do better?

Yes. The best line by MSE is `ŷ = 3x − 0.667`. Its predictions are 2.33, 5.33 and 8.33, with residuals 0.67, −1.33 and 0.67. Its MSE is **0.889**, far below 3.33. Notice that it is not exact at any point. A line that is a little wrong everywhere beats one that is perfect at one point and badly wrong at another.

</details>

## Finding the best line

There are two ways to find the best `w` and `b`.

1. **Closed form.** For linear regression with squared error, calculus gives a formula that jumps straight to the best parameters. This is what `np.polyfit` and scikit-learn's `LinearRegression` use under the hood, with some numerical care.
2. **Search.** Start with a guess, measure the loss, nudge the parameters to reduce it, and repeat. This is **gradient descent**, the subject of the next lesson.

If a formula exists, why search? Because almost no interesting model has one. A neural network with a billion parameters has no formula for its best weights. Gradient descent is the method that scales, so we use the easy case of a line to learn it.

Here is the whole thing in numpy. Everything is verified: run it and compare with the table.

```python
import numpy as np

x = np.array([1, 2, 3.0])
y = np.array([3, 4, 9.0])

pred = 2 * x                     # our guess: w=2, b=0
residual = y - pred
print("residuals:", residual)    # [1. 0. 3.]
print("MSE:", (residual ** 2).mean())    # 3.333...
print("MAE:", np.abs(residual).mean())   # 1.333...

w, b = np.polyfit(x, y, 1)       # closed-form best line
best = w * x + b
print(f"best line: y = {w:.3f}x + {b:.3f}")      # 3.000x + -0.667
print("best MSE:", ((y - best) ** 2).mean())     # 0.888...
```

## Where this goes wrong

A line is a strong assumption. If the true relationship curves, no `w` and `b` will fit well, however long you search. That is **underfitting**, and the loss stays high. The opposite problem, a model flexible enough to hit every training point and then fail on new ones, is the subject of lesson 10.

Also remember that loss is measured on the data you give it. As lesson 3 explained, you judge the model on a validation or test set it has not seen. A low training loss is necessary, not sufficient.

Finally, with many inputs the model becomes `ŷ = w₁x₁ + w₂x₂ + … + b`, a dot product from lesson 5. Everything in this lesson carries over: residuals, MSE, MAE. Only the number of parameters grows.

## Where this leads

You can now say what "good" means in numbers: a loss. The model has parameters, the loss scores them, and training means finding parameters with a low score. For a line you could solve it with a formula. For everything else you walk downhill on the loss, one small step at a time. That is gradient descent, next.
