---
last_modified_at: 2026-12-24
title: "Project: build and evaluate a spam classifier"
description: "Train a spam filter on 5,171 distinct real text messages, beat a do-nothing baseline, pick a threshold from the cost of each mistake, and write a model card."
track: ai
level: 2
order: 12
minutes: 20
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you can train a text classifier with a proper train, validation and test split, beat a baseline, choose a threshold by cost, read its mistakes, and write a one-paragraph model card."
prereq: "Lessons 7 to 11 of this level, and a free Google Colab notebook (or Python 3.10+ with scikit-learn and pandas installed)."
terms:
  - { t: "TF-IDF", d: "A way to turn text into numbers: each word is scored by how often it appears in a message, reduced if it appears in almost every message." }
  - { t: "Stratified split", d: "A split that keeps the same share of each class in every part, so a rare class is not lost by chance." }
  - { t: "Decision threshold", d: "The score above which the model says 'spam'. Moving it trades missed spam against lost real messages." }
  - { t: "Class weight", d: "A setting that makes mistakes on the rare class count for more during training." }
  - { t: "Model card", d: "A short written record of what a model is for, what data it saw, how it was tested and where it fails." }
mistake: "Choosing the threshold, or tuning anything else, by looking at the test set. The test set is a one-time exam. Once you tune against it, its score is no longer an honest estimate."
try_it:
  - "Open a new Colab notebook. Paste the script from Step 1 to 4 below into one cell and run it. Check that it reports 5,574 rows and 5,171 unique messages."
  - "Write down the baseline's accuracy and recall before you look at the model's numbers. Explain in one sentence why they look the way they do."
  - "Run the threshold step. Compare the total cost at the best threshold with the cost at 0.5."
  - "Change COST_LOST_HAM from 20 to 2 and re-run steps 5 and 6. Predict first: will the best threshold go up or down?"
  - "Run the final test and read the confusion matrix. Say what the two kinds of mistake mean for a person using the phone."
  - "Print and read the missed spam messages. Write down two patterns the model is missing."
  - "Write the model card (template at the end), using only numbers your own run produced."
quiz:
  - q: "In this project the 'always predict ham' baseline scores 87.4% accuracy on validation data. What does that tell you?"
    options:
      - "The data is easy, so any model will do well"
      - "Accuracy is a poor guide here, because 12.6% of messages are spam and the baseline finds none of them"
      - "The baseline is a good model and should be shipped"
      - "The split was done incorrectly"
    answer: 1
    why: "Most messages are not spam, so doing nothing is right most of the time. The baseline's recall of 0 shows it is useless. This is why you judge by recall and cost, not accuracy alone."
  - q: "Why is the threshold chosen on the validation set and not on the test set?"
    options:
      - "Because the test set is too small to compute a cost"
      - "Because the validation set has more spam in it"
      - "Because choosing on the test set turns it into training data, so its score becomes optimistic"
      - "Because thresholds only work on validation data"
    answer: 2
    why: "Any choice made by looking at a dataset fits to that dataset. The test set must stay untouched so its score estimates performance on new messages. Size and class share are not the reason."
  - q: "A lost real message costs 20 and a missed spam costs 1. The company decides a lost real message costs only 2. What should happen to the best threshold?"
    options:
      - "It stays exactly the same"
      - "It goes up, because the model should be more careful"
      - "It goes down or stays, because false alarms are now cheaper and catching more spam is worth it"
      - "It becomes meaningless because costs cannot change"
    answer: 2
    why: "When false alarms get cheaper, flagging more messages is less risky, so the cost-minimising threshold moves down. The tempting 'goes up' answer is what you would do if false alarms got more expensive."
  - q: "On the test set the model has precision 1.0 and recall 0.79. Which statement is correct?"
    options:
      - "Every message it flags is spam, but it misses about one spam message in five"
      - "It finds every spam message but sometimes flags real ones"
      - "It is wrong about one message in five overall"
      - "It cannot be improved without more data"
    answer: 0
    why: "Precision 1.0 means no real message was flagged. Recall 0.79 means about 21% of spam slipped through. The cost settings pushed the threshold up to protect real messages, which trades recall for precision."
go_deeper:
  - { title: "SMS Spam Collection (UCI Machine Learning Repository)", url: "https://archive.ics.uci.edu/dataset/228/sms+spam+collection", why: "the dataset used here, with its description and citation" }
  - { title: "Machine Learning Crash Course (Google)", url: "https://developers.google.com/machine-learning/crash-course", why: "more on classification, thresholds and data splits" }
  - { title: "Previous lesson: Metrics that don't lie, and baselines that are hard to beat", url: "/learn/ai/metrics-and-baselines/" }
  - { title: "Next lesson: Neurons, layers and activation functions", url: "/learn/ai/neurons-and-layers/", why: "Level 3 replaces the linear model with a network" }
---
## The brief

A phone company wants to filter spam text messages. You have **5,574 real English messages** in the file, each labelled `ham` (a normal message) or `spam`. After removing exact duplicates (explained in Step 1) there are **5,171**, and about 13% of them are spam. The company's rule of thumb: sending a real message to the spam folder is far worse than letting one spam message through. We will say **20 times worse**. That number is invented for the exercise, but the habit of writing the cost down is the real skill.

**Environment:** a free Colab notebook on the default CPU runtime. Nothing here needs a GPU. The dataset is the SMS Spam Collection from the UCI Machine Learning Repository (Almeida and Hidalgo), downloaded by the script itself. On a Mac with Python from python.org, a `CERTIFICATE_VERIFY_FAILED` error on the download usually means you need to run *Install Certificates.command* from your Python folder in Applications. The outputs quoted below came from Python 3.11 with scikit-learn 1.9.1.

## Step 1: load the data

```python
import csv
import io
import urllib.request
import zipfile

import numpy as np
import pandas as pd
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (average_precision_score, confusion_matrix,
                             f1_score, precision_score, recall_score)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline

URL = "https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip"

raw = urllib.request.urlopen(URL).read()
with zipfile.ZipFile(io.BytesIO(raw)) as z:
    with z.open("SMSSpamCollection") as f:
        df = pd.read_csv(f, sep="\t", header=None, names=["label", "text"],
                         quoting=csv.QUOTE_NONE)
print(len(df), "rows in the file")

df = df.drop_duplicates(subset="text").reset_index(drop=True)   # see below
df["y"] = (df["label"] == "spam").astype(int)
print(len(df), "unique messages;", round(df["y"].mean(), 3), "are spam")
```

The `quoting=csv.QUOTE_NONE` line matters. Messages contain quotation marks, and without it pandas silently merges a couple of rows. You should see `5574 rows in the file`. If you see 5,572, the quoting setting is missing.

The next line removes duplicates, and you should then see `5171 unique messages; 0.126 are spam`. Why bother? The file contains 403 rows whose text already appeared earlier, mostly short everyday replies such as "Sorry, I'll call later" and "Ok...", plus some repeated spam. If you split randomly, copies of the same message land on both sides. The model then sees a message in training and is tested on it again, which is like handing a student the exam answers. This is the duplicate leakage from lesson 3. The score looks better than it should, and it no longer estimates performance on new messages. Remove duplicates before splitting. (Messages that are similar but not identical still count as different here. Catching those needs fuzzier matching.)

## Step 2: split the data three ways

```python
X_tmp, X_test, y_tmp, y_test = train_test_split(
    df["text"], df["y"], test_size=0.15, stratify=df["y"], random_state=0)
X_train, X_val, y_train, y_val = train_test_split(
    X_tmp, y_tmp, test_size=0.1765, stratify=y_tmp, random_state=0)
print(len(X_train), len(X_val), len(X_test))
```

This gives roughly 70% for training, 15% for validation and 15% for the test set (3,619, 776 and 776 messages). `stratify` keeps the spam share equal in every part. The test set now goes in a drawer until Step 6.

## Step 3: the baseline

```python
base = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
base_pred = base.predict(X_val)
print("baseline accuracy:", round((base_pred == y_val).mean(), 3),
      "recall:", recall_score(y_val, base_pred))
```

In one run this printed accuracy 0.874 and recall 0.0. A model that does nothing is "87.4% accurate" and catches no spam at all. Keep that in mind when anyone quotes you an accuracy figure.

## Step 4: the model

```python
model = make_pipeline(
    TfidfVectorizer(lowercase=True, ngram_range=(1, 2), min_df=2),
    LogisticRegression(max_iter=1000, class_weight="balanced"),
)
model.fit(X_train, y_train)
val_score = model.predict_proba(X_val)[:, 1]
print("validation average precision:",
      round(average_precision_score(y_val, val_score), 3))
```

Three ideas from this level are in these few lines. **TF-IDF** turns each message into a vector of word scores (single words and pairs of words, ignoring any that appear in fewer than two messages). **Logistic regression** (lesson 9) turns that vector into a spam probability. `class_weight="balanced"` makes mistakes on the rarer class count for more, which compensates for there being many more ham messages than spam.

Average precision summarises how well the scores rank spam above ham, independent of any threshold. In one run it was 0.951 on validation.

## Step 5: choose the threshold from the costs

```python
COST_MISSED_SPAM = 1    # a spam message reaches the inbox
COST_LOST_HAM = 20      # a real message goes to the spam folder

def total_cost(y_true, score, threshold):
    pred = (score >= threshold).astype(int)
    fn = ((pred == 0) & (y_true == 1)).sum()
    fp = ((pred == 1) & (y_true == 0)).sum()
    return COST_MISSED_SPAM * fn + COST_LOST_HAM * fp

thresholds = np.linspace(0.05, 0.95, 19)
costs = [total_cost(y_val.to_numpy(), val_score, t) for t in thresholds]
best_t = float(thresholds[int(np.argmin(costs))])
print("best threshold:", round(best_t, 2), "cost:", min(costs),
      "(cost at 0.5:", total_cost(y_val.to_numpy(), val_score, 0.5), ")")
```

In one run the best threshold on validation data was 0.75, with a total cost of 20. At the default 0.5 the cost was 188. The default threshold is not special. It is a guess that ignores what the mistakes cost.

## Step 6: the one-time exam

```python
test_score = model.predict_proba(X_test)[:, 1]
test_pred = (test_score >= best_t).astype(int)
print(confusion_matrix(y_test, test_pred))
print("precision:", round(precision_score(y_test, test_pred), 3),
      "recall:", round(recall_score(y_test, test_pred), 3),
      "F1:", round(f1_score(y_test, test_pred), 3))
```

One run gave this confusion matrix (rows are the truth, columns the prediction):

| | Predicted ham | Predicted spam |
|---|---|---|
| **Actually ham** | 678 | 0 |
| **Actually spam** | 21 | 77 |

That is precision 1.0, recall 0.786 and F1 0.88 on 776 messages: no real message was lost, and 21 of the 98 spam messages got through.

**Your numbers will differ slightly.** They depend on the scikit-learn version and the split. Treat these as an example of the shape of the result, not a target. With only 98 spam messages in the test set, a difference of a few messages moves recall by several points.

## Step 7: read the mistakes

```python
errors = X_test[test_pred != y_test.to_numpy()]
for text, truth in zip(errors.head(8), y_test[errors.index].head(8)):
    print("spam" if truth else "ham ", "|", text[:90])
```

This is the most useful step, and it is the one people skip. In one run every error was a missed spam message. Several were written like ordinary messages ("LIFE has never been this much fun and great until you came in...", or "SMS. ac sun0819 posts HELLO: You seem cool, wanted to say hi..."), looked like news ("Latest News! Police station toilet stolen..."), or were subscription and ringtone offers. The model leans on words like "call", "txt" and "free" (these had among the largest weights in one run) and struggles when spam is written like a friend.

<details markdown="1">
<summary>Predict first, then reveal: what happens if you set the threshold back to 0.5 for the final test?</summary>

You catch more spam (recall goes up) but start flagging real messages (precision goes down). On validation, the total cost at 0.5 was nearly ten times the cost at the chosen threshold, mostly from lost real messages at 20 each. The threshold encodes a business decision, and 0.5 silently makes a different one.

</details>

## Step 8: write the model card

Fill in this template using only numbers from your own run:

```text
Model: TF-IDF (1-2 word n-grams) + logistic regression, balanced class weights.
Purpose: flag likely spam text messages for a spam folder.
Data: UCI SMS Spam Collection, 5,171 unique English messages (5,574 rows
  before removing exact duplicates), 12.6% spam.
Split: 70/15/15 stratified, random_state 0, duplicates removed first.
  Test set used once.
Threshold: <value>, chosen on validation to minimise cost
  (missed spam = 1, lost real message = 20; illustrative costs).
Test result: precision <x>, recall <y>, F1 <z>, n = 776.
Known weaknesses: <your two patterns from Step 7>.
Not suitable for: other languages, non-SMS text, or any setting where the
  cost of a lost message differs from the assumption above.
```

## What good looks like

- The test set was used exactly once, after the threshold was fixed.
- You can state, in a sentence each, what the baseline, precision and recall tell you.
- The threshold has a written reason, not just a number.
- The model card names failure patterns you actually saw, and does not claim more than 776 test messages can support.

## Where this leads

You have now done the whole classical loop: split, baseline, train, choose a threshold, test once, read the errors. The model here is linear, so it can only draw straight boundaries through word scores. In Level 3 you will replace it with a neural network, learn how backpropagation trains one, and build a tiny learning engine from scratch.
