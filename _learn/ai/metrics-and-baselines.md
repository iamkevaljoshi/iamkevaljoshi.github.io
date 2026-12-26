---
last_modified_at: 2026-12-24
title: "Metrics that don't lie, and baselines that are hard to beat"
seo_title: "Metrics that don't lie, and baselines that are hard to beat"
description: "Why accuracy misleads on imbalanced data, how precision, recall, F1 and ROC-AUC fix that, how to pick a threshold by cost, and which baselines to beat first."
track: ai
level: 2
order: 11
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can read a confusion matrix, compute precision, recall and F1 by hand, choose a threshold using the cost of each mistake, and set up honest baselines before trusting a model."
prereq: "Lesson 9 (probabilities and thresholds) and lesson 10 (validation data)."
terms:
  - { t: "Confusion matrix", d: "A table of counts: true positives, false positives, false negatives and true negatives." }
  - { t: "Precision", d: "Of the examples the model flagged positive, the fraction that really are positive: TP / (TP + FP)." }
  - { t: "Recall", d: "Of the examples that really are positive, the fraction the model found: TP / (TP + FN)." }
  - { t: "F1 score", d: "The harmonic mean of precision and recall, which is low if either is low." }
  - { t: "ROC-AUC", d: "The probability that a random positive example is scored higher than a random negative one. 0.5 is chance, 1.0 is perfect ranking." }
  - { t: "Baseline", d: "A simple, cheap model whose score your real model must beat to justify its existence." }
mistake: "Reporting accuracy on imbalanced data. If 1% of transactions are fraud, a model that never flags anything scores 99% and catches nothing."
try_it:
  - "Fill in the confusion matrix for the 'never flag fraud' model and compute its accuracy, precision and recall."
  - "Compute precision, recall and F1 for the second model in the table by hand, then check with the code."
  - "Re-run the cost calculation with a missed fraud costing 20 instead of 100. Which threshold wins now?"
  - "Work out ROC-AUC for the six-example list by counting winning pairs."
  - "Run the baseline script and compare accuracy with recall and average precision for each model."
  - "Pick a problem from your own work and write down the cost of a false positive and of a false negative."
quiz:
  - q: "A disease affects 2% of patients. A model that predicts 'healthy' for everyone has which accuracy and recall?"
    options:
      - "Accuracy 50%, recall 50%"
      - "Accuracy 98%, recall 98%"
      - "Accuracy 98%, recall 0%"
      - "Accuracy 2%, recall 100%"
    answer: 2
    why: "It is right on all the healthy patients (98%) and finds none of the sick ones (recall 0). This is the accuracy trap. Recall is the metric that exposes it."
  - q: "A model flags 200 transactions, of which 60 are fraud. There are 100 frauds in total. What are its precision and recall?"
    options:
      - "Precision 0.6, recall 0.3"
      - "Precision 0.3, recall 0.6"
      - "Precision 0.3, recall 0.3"
      - "Precision 0.6, recall 0.6"
    answer: 1
    why: "Precision is 60 of 200 flagged = 0.3. Recall is 60 of 100 real frauds = 0.6. The tempting swapped answer confuses what each denominator counts: flagged items for precision, real positives for recall."
  - q: "Missing a fraud costs 100 and a false alarm costs 2. Which threshold policy makes the most sense?"
    options:
      - "Always use 0.5, because it is the standard"
      - "Whichever maximises accuracy"
      - "Flag nothing, to avoid false alarms"
      - "Lower the threshold until the total cost is smallest, accepting more false alarms"
    answer: 3
    why: "When a miss is 50 times costlier than a false alarm, flagging more is worth it up to a point. The threshold should minimise total cost on validation data. The 0.5 default and accuracy ignore the costs completely."
  - q: "You build a gradient-boosted tree model for a customer table and a logistic regression on the same data. What should you do first?"
    options:
      - "Compare both against a majority-class baseline on the same held-out data and the metric that matches the cost"
      - "Pick the more complex model, since complexity means accuracy"
      - "Report training accuracy for both"
      - "Skip the baseline, since it cannot be competitive"
    answer: 0
    why: "A baseline tells you how much value the model adds at all. Complexity does not guarantee a better model, and training accuracy is optimistic. Simple baselines are often surprisingly hard to beat."
go_deeper:
  - { title: "Machine Learning Crash Course: Classification metrics", url: "https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall", why: "accuracy, precision, recall, ROC and AUC with interactive examples" }
  - { title: "Dive into Deep Learning: Generalization in classification", url: "https://d2l.ai/chapter_linear-classification/generalization-classification.html", why: "free textbook treatment of evaluation and model selection" }
  - { title: "Next lesson: Project: build and evaluate a spam classifier", url: "/learn/ai/project-spam-classifier/" }
---
## The problem: 99% accurate and completely useless

A bank has 10,000 card transactions. 100 are fraud. You build a model that always says "legitimate". Its accuracy is 9,900 out of 10,000, or **99%**. It also catches **zero** frauds.

This is the **accuracy trap**: when one class is rare, accuracy mostly measures how common the common class is. You need metrics that look at each kind of mistake separately.

## The confusion matrix

Every prediction falls in one of four boxes. Call fraud the "positive" class.

| | Predicted fraud | Predicted legitimate |
|---|---|---|
| **Actually fraud** | True positive (TP): caught | False negative (FN): missed |
| **Actually legitimate** | False positive (FP): false alarm | True negative (TN): correctly ignored |

Now take a real model. It flags 200 transactions, and 60 of them are truly fraud.

| | Predicted fraud | Predicted legitimate | Total |
|---|---|---|---|
| **Actually fraud** | 60 | 40 | 100 |
| **Actually legitimate** | 140 | 9,760 | 9,900 |

Its accuracy is (60 + 9,760) / 10,000 = **98.2%**, lower than the do-nothing model. And yet it is far more useful. That is the point: accuracy ranked the useless model first.

## Precision, recall and F1

- **Precision** = TP / (TP + FP) = 60 / 200 = **0.30**. When it raises an alarm, how often is it right?
- **Recall** = TP / (TP + FN) = 60 / 100 = **0.60**. Of the real frauds, how many did it find?
- **F1** = 2 × precision × recall / (precision + recall) = 2 × 0.3 × 0.6 / 0.9 = **0.40**. It is the harmonic mean, which stays low unless both are decent.

The do-nothing model has recall 0 and an undefined precision (it flags nothing, so you divide zero by zero). Precision and recall pull in opposite directions: flag more and recall rises while precision usually falls. Which matters more depends on the cost of each mistake.

<details markdown="1">
<summary>Predict first, then reveal: the threshold moves from 0.5 to 0.2. Better or worse?</summary>

Say the fraud team tells you a missed fraud costs about 100 (a refund and a chargeback fee) and a false alarm costs about 2 (a text message and a minute of someone's time). Lowering the threshold makes the model flag more. Suppose at the lower threshold it catches 80 of the 100 frauds but flags 400 innocent transactions.

| Policy | TP | FN | FP | Precision | Recall | Total cost |
|---|---|---|---|---|---|---|
| Flag nothing | 0 | 100 | 0 | n/a | 0.00 | 100 × 100 = 10,000 |
| Threshold 0.5 | 60 | 40 | 140 | 0.30 | 0.60 | 40 × 100 + 140 × 2 = 4,280 |
| Threshold 0.2 | 80 | 20 | 400 | 0.17 | 0.80 | 20 × 100 + 400 × 2 = 2,800 |

The lower threshold has worse precision and better recall, and it is cheaper overall. Different costs would reverse this. If a false alarm cost 20 (say, a blocked card on holiday), the 0.5 threshold would win: 6,800 against 10,000 at 0.2. There is no best threshold without costs, so ask for them. Choose on validation data, and then report once on the test set.

</details>

## ROC-AUC: ranking without choosing a threshold

Most models output a score, and thresholds turn it into a decision. **ROC-AUC** (area under the receiver operating characteristic curve) judges the scores themselves. It equals the probability that a randomly chosen positive example gets a higher score than a randomly chosen negative one (ties count as half).

A tiny example. Three positives score 0.9, 0.8 and 0.4. Four negatives score 0.7, 0.3, 0.2 and 0.1. There are 3 × 4 = 12 positive-negative pairs. The positive wins in 4 pairs for 0.9, 4 for 0.8, and 3 for 0.4 (it loses to 0.7). That is 11 of 12, so AUC = **0.917**. A random scorer gets 0.5.

AUC is useful for comparing models, but be careful. With very rare positives it can look excellent while precision is poor, because the huge pool of negatives hides false alarms. For rare events, also look at **precision-recall** curves and average precision.

## The numbers in code

```python
import numpy as np

tp, fn, fp, tn = 60, 40, 140, 9760
accuracy = (tp + tn) / (tp + fn + fp + tn)
precision = tp / (tp + fp)
recall = tp / (tp + fn)
f1 = 2 * precision * recall / (precision + recall)
print(accuracy, precision, recall, f1)       # 0.982 0.3 0.6 0.4 (approximately)

# Costs: a miss costs 100, a false alarm costs 2
for name, (tp_, fn_, fp_) in {"0.5": (60, 40, 140), "0.2": (80, 20, 400)}.items():
    print(name, fn_ * 100 + fp_ * 2)         # 4280 and 2800

# ROC-AUC by counting winning pairs
pos = np.array([0.9, 0.8, 0.4])
neg = np.array([0.7, 0.3, 0.2, 0.1])
print((pos[:, None] > neg[None, :]).mean())  # 0.9166...
```

## Baselines that are hard to beat

A model score means nothing without something to compare it with. Always build the cheap options first.

1. **Majority class, or predict the mean.** The do-nothing model. If your model barely beats it, you have learnt nothing.
2. **A simple rule.** "Flag any transaction over 5,000." Business rules are baselines too.
3. **Logistic regression or linear regression.** Fast, interpretable, and often within a few points of anything fancier.
4. **Gradient-boosted decision trees** (XGBoost, LightGBM, scikit-learn's `HistGradientBoostingClassifier`). On tabular data (rows and columns, like a customer table) these remain very strong, and at the time of writing (December 2026) they are still the first thing to try before a neural network. For small tables (thousands of rows), pretrained tabular foundation models such as TabPFN (Hollmann et al., Nature, 2025) are also worth trying alongside them.

This script compares three baselines on a synthetic, imbalanced dataset with scikit-learn (`pip install scikit-learn`). It prints several metrics so you can see accuracy hide what recall reveals.

```python
from sklearn.datasets import make_classification
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, average_precision_score, recall_score
from sklearn.model_selection import train_test_split

X, y = make_classification(n_samples=20000, n_features=20, n_informative=6,
                           weights=[0.99], flip_y=0.01, random_state=0)
X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25,
                                          stratify=y, random_state=0)

models = {
    "majority class": DummyClassifier(strategy="most_frequent"),
    "logistic regression": LogisticRegression(max_iter=1000),
    "gradient-boosted trees": HistGradientBoostingClassifier(random_state=0),
}
for name, model in models.items():
    model.fit(X_tr, y_tr)
    pred = model.predict(X_te)
    score = model.predict_proba(X_te)[:, 1]
    print(f"{name:24s} accuracy={accuracy_score(y_te, pred):.3f} "
          f"recall={recall_score(y_te, pred):.3f} "
          f"avg precision={average_precision_score(y_te, score):.3f}")
```

Expect all three to show accuracy near 0.99, while recall and average precision separate them. In a run with scikit-learn 1.9.1 the accuracies were 0.985, 0.986 and 0.986, the recalls 0.000, 0.065 and 0.195, and the average precisions 0.015, 0.331 and 0.326. Other versions can differ slightly, so do not treat any single run as a benchmark.

## Where this leads

You can now train a classifier, check it generalises, and judge it with metrics that match what mistakes cost. Time to put all of it together. In the project, you will build a spam classifier on a real public dataset, compare it with a baseline, pick a threshold from the cost of a lost email, and write a short model card.
