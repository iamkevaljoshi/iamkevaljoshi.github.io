---
last_modified_at: 2026-12-24
title: "Data, features, labels and the train, validation and test split"
seo_title: "Data, features, labels and the train/validation/test split"
description: "How tabular data becomes model input, why you split it into train, validation and test sets, and how data leakage fakes good results."
track: ai
level: 1
order: 3
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can identify features and labels in a dataset, split it correctly, and spot a leaking feature before it fools you."
prereq: "Lessons 1 and 2."
terms:
  - { t: "Feature", d: "One input column the model may use, such as floor area or number of past orders." }
  - { t: "Label (target)", d: "The answer you want the model to predict, such as the sale price or whether a customer left." }
  - { t: "Training set", d: "The data the model learns from." }
  - { t: "Validation set", d: "Data used to compare models and settings while you are still building." }
  - { t: "Test set", d: "Data held back until the end, used once to estimate real-world performance." }
  - { t: "Data leakage", d: "When a feature carries information about the label that will not be available at prediction time." }
mistake: "Looking at the test score, changing the model, and looking again. After a few rounds the test set has quietly become part of training and the final number is too optimistic."
try_it:
  - "Open any spreadsheet you own. Mark which column you would predict (the label) and which columns are features."
  - "For each feature, ask: would I know this value at the moment I need the prediction?"
  - "Split 1,000 rows by hand on paper: how many go to train, validation and test with a 70/15/15 split?"
  - "Write a feature that would leak the label for a churn model, and explain why it leaks."
  - "Count the classes in a label column. Is one class more than 90 percent of the rows?"
  - "Run the numpy split snippet below and change the seed. Notice that a different seed gives a different split."
quiz:
  - q: "A churn model includes a feature 'days since cancellation request'. It scores 99 percent in testing. What is the most likely explanation?"
    options:
      - "The model is excellent and ready to deploy"
      - "The test set is too small"
      - "Leakage: the feature is only filled in after the customer decides to leave"
      - "The label is numeric"
    answer: 2
    why: "At the moment you need to predict churn, the cancellation has not happened, so the feature would be empty. The model is reading the answer. Excellent models are the tempting explanation, but 99 percent on a hard problem should make you suspicious."
  - q: "Why should the test set be used only once, at the end?"
    options:
      - "Because every look and adjustment turns it into extra training data in effect"
      - "Because the test set is smaller than the training set"
      - "Because models forget what they learned after testing"
      - "Because testing is expensive in memory"
    answer: 0
    why: "If you tune against the test score, your choices adapt to that particular sample, and the score stops being an honest estimate. The validation set exists so that you can tune freely."
  - q: "Which feature set is safe for predicting a house sale price at listing time?"
    options:
      - "Floor area, bedrooms, postcode and the sale price of this same listing"
      - "Floor area, bedrooms, postcode and the price the buyer finally paid"
      - "Floor area, bedrooms, postcode and the agent's commission on the sale"
      - "Floor area, bedrooms and postcode"
    answer: 3
    why: "Only the last set uses information known at listing time. The sale price is the label itself, the buyer's final price is the same thing, and the commission is computed from the sale, so all three leak it."
  - q: "A fraud dataset has 10,000 transactions, of which 50 are fraud. A model that always predicts 'not fraud' gets what accuracy, and what does this tell you?"
    options:
      - "50 percent, so the dataset is balanced"
      - "99.5 percent, so accuracy alone can mislead on imbalanced classes"
      - "0.5 percent, so the model is useless"
      - "100 percent, so the model is perfect"
    answer: 1
    why: "9,950 of 10,000 are correct, so accuracy is 99.5 percent while catching no fraud at all. Imbalanced classes need other metrics, which lesson 11 covers."
go_deeper:
  - { title: "Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course", why: "short modules on datasets, generalisation and splits" }
  - { title: "Dive into Deep Learning: Preliminaries", url: "https://d2l.ai/chapter_preliminaries/index.html", why: "preliminaries chapter on data handling" }
  - { title: "Next lesson: A model is a function with parameters", url: "/learn/ai/models-are-functions/" }
---
## The problem: a model that was perfect until it met real customers

A team builds a model to predict which subscribers will cancel. In testing it scores 99 percent. In production it is no better than a coin flip. Nothing is wrong with the algorithm. One column in the data, "days since cancellation request", was empty for loyal customers and filled for leavers. The model learned to read that column. In real life, at the time you need the prediction, the column does not exist yet.

Most failed machine learning projects fail in the data, not the model. This lesson gives you the vocabulary and the habits to avoid that.

## Rows, features and labels

A dataset is a table. Each **row** is one example. Each **column** is either a **feature** (an input) or the **label** (what you predict).

| size_m2 | bedrooms | postcode | price (label) |
|---|---|---|---|
| 62 | 2 | E8 | 410,000 |
| 95 | 3 | SW4 | 690,000 |
| 48 | 1 | E8 | 365,000 |

Here `size_m2`, `bedrooms` and `postcode` are features, and `price` is the label. A model sees only numbers, so a text column like `postcode` must first be converted, for example into one yes/no column per postcode. Turning raw columns into good inputs is called **feature engineering**, and for tabular data it often matters more than the choice of algorithm.

In deep learning the model learns its own features from raw pixels or tokens. The idea of "input and label" stays the same.

## Three sets, three jobs

Never judge a model on the data it learned from. A model can memorise its training rows and look perfect while failing on anything new. So split the data before you begin.

| Set | Typical share | Job |
|---|---|---|
| Training | 70 percent | The model learns from it |
| Validation | 15 percent | You compare models and settings on it |
| Test | 15 percent | You measure the final result, once |

With 1,000 rows, that is 700, 150 and 150. The shares are a convention, not a rule. With a million rows, 1 percent for test can be plenty. With 200 rows you would use a different technique called cross-validation (Level 2).

The test set is a sealed envelope. Every time you peek and then change something, you leak a little of it into your decisions. Use the validation set for all the experimenting, and open the envelope at the end.

Here is a split in numpy. It shuffles row numbers with a fixed seed so you can repeat it.

```python
import numpy as np

n = 1000
rng = np.random.default_rng(42)
idx = rng.permutation(n)

train_idx = idx[:700]
val_idx = idx[700:850]
test_idx = idx[850:]

print(len(train_idx), len(val_idx), len(test_idx))        # 700 150 150
print(len(set(train_idx) & set(test_idx)))                # 0 overlap
```

For time-ordered data, such as sales by month, do not shuffle. Train on the past and test on the future, because that is how the model will be used.

## Leakage: when the answer sneaks in

**Data leakage** means a feature contains information you would not have when making a real prediction. It is the most common reason a model looks wonderful and then fails. Examples:

- **Future information.** "Days since cancellation request" in a churn model, or "treatment given" in a model that predicts who needs treatment.
- **The label in disguise.** A fraud model with a column "chargeback filed". It records the answer.
- **Duplicates across splits.** The same customer appears in training and test, so the model has effectively seen the test answer.
- **Preprocessing on everything.** Computing an average over the whole dataset before splitting lets test information flow into training.

The test is a single question per feature: *at the moment I need the prediction, will I know this value?* If not, remove it. Another warning sign is a score that is far better than the problem deserves.

<details markdown="1">
<summary>Predict first, then reveal: you have 3 photos each of 100 patients. Is a random split by photo safe?</summary>

No. Photos of the same patient would land in both training and test, and the model could score well by recognising the patient's skin or scanner rather than the condition. Split by patient, so that all of one person's photos stay on one side. Whenever rows are related, the split must respect the grouping, or the test set is not independent.

</details>

## Garbage in, garbage out, and imbalance

A model learns whatever pattern the data contains, including mistakes. Wrong labels, missing values filled carelessly, and samples that are unlike the real users (for example only data from one country) all show up as bad behaviour later. Look at your data before modelling. Plot it, count it, read some rows.

Also count the classes. Suppose a fraud dataset has 10,000 transactions and only 50 are fraud. A model that always says "not fraud" is right 9,950 times, which is 99.5 percent accuracy, and catches nothing. This is **class imbalance**. It does not stop you modelling, but it means plain accuracy is the wrong yardstick. Lesson 11 shows better ones.

## Where this leads

You now know what goes into a model and how to keep your measurements honest. The next lesson opens the model itself and shows that, at heart, it is a function: inputs in, a prediction out, with a few adjustable numbers in the middle.
