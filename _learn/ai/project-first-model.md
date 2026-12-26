---
last_modified_at: 2026-12-24
title: "Project: train and evaluate your first model"
description: "Train your first model in Google Colab with scikit-learn: split California housing data, beat a mean baseline, report MAE and write three observations."
track: ai
level: 1
order: 6
minutes: 15
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you can load a real dataset, split it, train a baseline and a linear model, report mean absolute error on held-out data, and write three evidence-based observations."
prereq: "Lessons 1 to 5 of this level."
terms:
  - { t: "Baseline", d: "A deliberately simple predictor, such as always guessing the average, that any real model must beat." }
  - { t: "Mean absolute error (MAE)", d: "The average size of the gap between prediction and truth, in the same units as the label." }
  - { t: "Overfitting", d: "When a model does much better on its training data than on new data." }
  - { t: "Random seed", d: "A number that makes a random process, like a split, repeatable." }
mistake: "Reporting a model's score without a baseline. An error figure sounds fine until you learn that guessing the average does almost as well."
try_it:
  - "Open Google Colab (colab.research.google.com), create a new notebook and keep the default CPU runtime. No GPU is needed."
  - "Paste the code below into one cell and run it. It loads the California housing data, which scikit-learn downloads on first use."
  - "Look at the first rows and the summary. Which column is the label, and what unit is it in?"
  - "Read the baseline MAE. This is the number to beat."
  - "Read the linear model's MAE on the test set and on the training set, and compare."
  - "Read the coefficients and write which feature moves the prediction most per unit."
  - "Write three observations in a text cell, each backed by a number from your output."
quiz:
  - q: "Why is the baseline (always predict the training mean) useful?"
    options:
      - "It is the best model you can build"
      - "It sets the minimum a real model must beat to be worth using"
      - "It avoids the need for a test set"
      - "It makes training faster"
    answer: 1
    why: "A model's error means little alone. The baseline shows what no-effort guessing achieves. It is not a good model and it does not replace a test set."
  - q: "The label in this dataset is median house value in units of $100,000. A test MAE of 0.5 means:"
    options:
      - "Predictions are off by 50 cents on average"
      - "Predictions are off by 0.5 percent on average"
      - "Predictions are off by about $50,000 on average"
      - "Half of the predictions are exactly right"
    answer: 2
    why: "MAE is in the label's units: 0.5 × $100,000 = $50,000. Reading it as a percentage is the tempting error, because MAE is an absolute gap rather than a ratio."
  - q: "Training MAE is 0.52 and test MAE is 0.53. What does the small gap suggest?"
    options:
      - "Severe overfitting"
      - "Data leakage, because the numbers match"
      - "The model generalises about as well as it fits, so it is probably not overfitting"
      - "The test set was used for training"
    answer: 2
    why: "A big gap (much better on train than test) signals overfitting. Near-equal errors for a simple model are normal. A model with only nine numbers has little room to memorise."
  - q: "Why do we call train_test_split with a fixed random_state?"
    options:
      - "To make the split identical on every run so results are repeatable"
      - "To make the model more accurate"
      - "To stop the test set being used"
      - "To balance the classes"
    answer: 0
    why: "The seed fixes the shuffle, so you and a colleague get the same numbers. It does not change accuracy, and class balance is irrelevant here because the label is a number."
go_deeper:
  - { title: "scikit-learn: California housing dataset", url: "https://scikit-learn.org/stable/modules/generated/sklearn.datasets.fetch_california_housing.html", why: "what each column means and where the data comes from" }
  - { title: "Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course", why: "revisit linear regression with interactive exercises" }
  - { title: "Next lesson: Linear regression and loss", url: "/learn/ai/linear-regression-and-loss/" }
---
## The brief

Predict the median house value in a California census block from eight numbers about the block, such as median income, house age and location. You will train two models and compare them honestly:

1. A **baseline** that ignores the features and predicts the average training price.
2. A **linear regression** that learns one weight per feature plus a bias, exactly the `price = w × size + b` idea from lesson 4, with eight features instead of one.

You judge both on a held-out **test set** using **mean absolute error (MAE)**: the average of |prediction − truth|.

**Environment:** a free Google Colab notebook on the default CPU runtime. It also runs on a laptop with Python 3.10 or later. Colab already includes scikit-learn and pandas. On a laptop, first run `pip install scikit-learn pandas`. The outputs quoted in this lesson came from Python 3.11 with scikit-learn 1.9.1, pandas 3.1.2 and numpy 2.4.6.

## The code

Paste this into one Colab cell and run it. The dataset downloads from the scikit-learn servers the first time, so the notebook needs internet access.

```python
import numpy as np
import pandas as pd
from sklearn.datasets import fetch_california_housing
from sklearn.model_selection import train_test_split
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

# 1. Load the data (features X, label y)
data = fetch_california_housing(as_frame=True)
X, y = data.data, data.target          # y is in units of $100,000
print(X.shape)                          # (20640, 8)
print(X.head())
print(y.describe())

# 2. Split: 80 percent train, 20 percent test, repeatable
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
print(len(X_train), len(X_test))        # 16512 4128

# 3. Baseline: always predict the mean of the training labels
baseline = DummyRegressor(strategy="mean")
baseline.fit(X_train, y_train)
baseline_mae = mean_absolute_error(y_test, baseline.predict(X_test))

# 4. Linear model: learn one weight per feature plus a bias
model = LinearRegression()
model.fit(X_train, y_train)
train_mae = mean_absolute_error(y_train, model.predict(X_train))
test_mae = mean_absolute_error(y_test, model.predict(X_test))

# 5. Report in the label's units and in dollars
print(f"Baseline test MAE : {baseline_mae:.3f}  (about ${baseline_mae * 100_000:,.0f})")
print(f"Linear   train MAE: {train_mae:.3f}")
print(f"Linear   test  MAE: {test_mae:.3f}  (about ${test_mae * 100_000:,.0f})")

# 6. Look inside the model: its parameters (theta)
coefs = pd.Series(model.coef_, index=X.columns).sort_values()
print(coefs)
print("bias:", model.intercept_)
```

## What the numbers mean

The 20,640 rows are census block groups from the 1990 US census, so this is a teaching dataset, not a guide to today's prices. The label is capped at 5 (that is, $500,000) in the original data, so very expensive blocks are all recorded at the same value, which makes the highest prices hard for any model to predict.

Run the cell and compare three numbers:

| Number | Question it answers |
|---|---|
| Baseline test MAE | How wrong is no-effort guessing? |
| Linear test MAE | How wrong is the learned model on unseen data? |
| Linear train MAE | Is the model much better on data it has seen? |

Your linear model should score clearly lower than the baseline on the test set. If it does not, check that you did not accidentally run the baseline twice or pass the wrong arrays. Your numbers should match a run with the same library versions closely, and small differences can come from other versions, so quote your own output in your notes.

Now read the coefficients. Each one is the amount the prediction changes when that feature rises by one unit, with the others held fixed. Features are on different scales (income is in tens of thousands of dollars, latitude is in degrees), so coefficients are not directly comparable in size. Treat them as hints, not a ranking. Lesson 8 shows how scaling the inputs fixes that, with a short `StandardScaler` example.

<details markdown="1">
<summary>Predict first, then reveal: will the linear model's training MAE be a lot lower than its test MAE?</summary>

Probably not. A linear model has just nine numbers (eight weights and a bias), far too few to memorise 16,512 training rows, so it scores about the same on both sets. A flexible model, such as a deep decision tree, can memorise and would show a big gap, with a tiny training error and a worse test error. The gap between train and test error is your overfitting detector, and you will use it constantly in Level 2.

</details>

## Write your three observations

In a text cell, write three short observations, each tied to a number you can point to. For example:

1. **Does the model beat the baseline?** State both MAEs and the difference, in dollars.
2. **Is it overfitting?** Compare train and test MAE and say what the gap tells you.
3. **What did it learn?** Name the feature with the largest-magnitude coefficient and say one reason that could be sensible, and one reason to be careful about reading it causally. Careful: `AveRooms` and `AveBedrms` move together, so their weights partly cancel (in one run `AveBedrms` was positive and `AveRooms` negative). Do not read either one alone. `MedInc` is a safer feature to reason about.

A good observation names the evidence and stays modest. "The model predicts within about $X on average" is better than "the model is accurate". Also note a limit: a linear model draws straight-line relationships, and house prices near the coast are probably not straight lines.

## Common snags

- **The download fails.** Check that Colab has internet access, then rerun the cell. On a Mac with Python from python.org, a `CERTIFICATE_VERIFY_FAILED` error usually means you need to run *Install Certificates.command* from your Python folder in Applications. The dataset is fetched once and cached for the session.
- **Your numbers differ from a friend's.** Different library versions and a different `random_state` change the split. Fix the seed, as the code does, and compare like with like.
- **The linear model barely beats the baseline.** Check that you evaluated on `X_test` and not on a shuffled copy of `y_test`. Row order must match between features and labels.
- **You want to try more.** Change one thing at a time and write down what changed. If you try ten variations and quote the best test score, you have used the test set for tuning, which lesson 3 warned against.

## What good looks like

- The split happens before any model sees the data, and the test set is used once for the final numbers.
- The baseline is reported next to the model, in the same units.
- Errors are stated in dollars, not only in the dataset's units.
- Train and test errors are compared.
- Observations cite numbers from your own run and admit one limitation.
- The notebook runs from top to bottom without edits.

<details markdown="1">
<summary>Stretch: add a validation set and a stronger model</summary>

Split off 15 percent of the training data as validation, then compare `LinearRegression` with `sklearn.ensemble.HistGradientBoostingRegressor` on the validation set. Pick the winner by validation MAE, and only then compute its test MAE. Notice how the winner's test score is the one number you quote. This repeats the discipline of lesson 3 with a real choice to make.

</details>

## Where this leads

You have done the full loop once: data, split, baseline, model, honest measurement. In Level 2 you will open the box. Why does a straight line fit by minimising an error, how does the computer find the best weights without a formula, and what happens when a model gets too clever? The first stop is the loss function that defined "wrong" in this project.
