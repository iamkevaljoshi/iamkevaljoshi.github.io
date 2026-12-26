---
last_modified_at: 2026-12-24
title: "How machines learn: supervised, unsupervised and reinforcement learning"
seo_title: "How machines learn: supervised, unsupervised and RL"
description: "The main ways a machine learns: supervised, unsupervised, self-supervised and reinforcement learning, with a table that maps real problems to the right type."
track: ai
level: 1
order: 2
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can look at a problem and say whether it is regression, classification, clustering, self-supervised or reinforcement learning, and what data it needs."
prereq: "Lesson 1, What AI is."
terms:
  - { t: "Supervised learning", d: "Learning from examples that each come with the right answer (a label)." }
  - { t: "Regression", d: "Supervised learning where the answer is a number, such as a price." }
  - { t: "Classification", d: "Supervised learning where the answer is a category, such as spam or not spam." }
  - { t: "Unsupervised learning", d: "Finding structure in data that has no labels, such as groups of similar customers." }
  - { t: "Self-supervised learning", d: "Learning where the labels are made from the data itself, such as hiding the next word and predicting it." }
  - { t: "Reinforcement learning (RL)", d: "Learning by trial and error, guided by a reward signal." }
mistake: "Assuming every AI system needs humans to label millions of examples. Language models avoid this by using self-supervised learning, where the text provides its own labels."
try_it:
  - "Take five apps on your phone and decide which learning type is probably behind one feature of each."
  - "For each feature, write what the input is and what the output is."
  - "Write down a regression problem and a classification problem from your own work. What is the target in each?"
  - "Look at a sentence and hide its last word. Notice that the hidden word is a free label."
  - "Think of a task with a clear score, like a game. Why does it suit reinforcement learning?"
quiz:
  - q: "You have 20,000 past house sales with their sale prices and want to predict the price of a new house. This is:"
    options:
      - "Clustering"
      - "Classification"
      - "Reinforcement learning"
      - "Regression"
    answer: 3
    why: "The target is a number and you have labelled examples, so it is supervised regression. Classification predicts a category, so it is the tempting but wrong choice."
  - q: "You have purchase histories for 500,000 shoppers and no labels, and want to find groups of similar shoppers. This is:"
    options:
      - "Unsupervised learning, specifically clustering"
      - "Supervised classification, with shoppers as classes"
      - "Self-supervised learning on the purchase labels"
      - "Reinforcement learning with shoppers as rewards"
    answer: 0
    why: "No labels exist and you want structure, so it is unsupervised. It is not classification because you have no known classes to predict."
  - q: "What is the label when a language model trains on the sentence 'the cat sat on the mat'?"
    options:
      - "A human rating of whether the sentence is grammatical"
      - "For each position, the actual next word in the sentence"
      - "The topic of the sentence, assigned by an annotator"
      - "There is no label, so training cannot happen"
    answer: 1
    why: "Self-supervised learning builds the label from the data: given 'the cat sat on the', the label is 'mat'. This is why web-scale text is usable without human annotators."
  - q: "Which situation best fits reinforcement learning?"
    options:
      - "Sorting photos into cats and dogs using labelled photos"
      - "Compressing a dataset to two dimensions for plotting"
      - "Training a game-playing agent that is scored only at the end of each game"
      - "Predicting next month's sales from the last five years"
    answer: 2
    why: "RL fits sequences of decisions with delayed reward. The other three have labels or no feedback loop. Supervised learning is the tempting default but it needs a correct answer for each step."
go_deeper:
  - { title: "Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course", why: "short interactive modules on supervised learning" }
  - { title: "Dive into Deep Learning: Introduction", url: "https://d2l.ai/chapter_introduction/index.html", why: "a free textbook with runnable code" }
  - { title: "Next lesson: Data, features, labels and the train, validation and test split", url: "/learn/ai/data-features-labels/" }
---
## The problem: how does the computer know it is right?

A child learns "dog" because adults point at dogs and say the word. A child learns that stoves are hot because touching one hurts. A child learns what a "typical kitchen" looks like just by walking into hundreds of them. Those are three different kinds of feedback, and machine learning has the same three, plus a clever fourth.

What separates them is simple: **what feedback does the learner get?**

## Supervised learning: examples with answers

You show the model inputs together with the correct outputs, called **labels**. It adjusts itself until its predictions match the labels, then you use it on inputs it has not seen. There are two flavours.

- **Regression** predicts a number: the price of a house, tomorrow's temperature, how many minutes a delivery will take.
- **Classification** predicts a category: spam or not spam, which digit is in a photo, which of ten products a customer will buy.

Most business machine learning is supervised. Its cost is the labels: someone has to produce them, and wrong labels teach wrong lessons.

## Unsupervised learning: no answers, just structure

Here there are no labels. You ask the algorithm to find patterns.

- **Clustering** groups similar items, for example segmenting customers by how they shop.
- **Dimensionality reduction** squeezes many columns into a few while keeping the important variation, which helps with plotting and compression.

The catch is that nobody tells you whether the groups are "right". You judge them by whether they are useful.

## Self-supervised learning: free labels

This is the trick behind language models. Take any text and hide part of it. The hidden part becomes the label.

| Input the model sees | Label (taken from the text itself) |
|---|---|
| the | cat |
| the cat | sat |
| the cat sat | on |
| the cat sat on | the |
| the cat sat on the | mat |

One sentence gave five training examples with no human effort. Apply it to trillions of words from books, web pages and code, and you get an enormous labelled dataset for free. The model that learns this game is learning to predict the next word, and in doing so it has to pick up grammar, facts and some reasoning. Lesson 21 builds this up properly. The same idea works for images (hide a patch and predict it) and for audio.

Self-supervised learning is technically supervised, since there are labels, but the labels cost nothing. That is why it scales.

## Reinforcement learning: trial, error, reward

In **reinforcement learning (RL)** an agent takes actions in an environment and receives a **reward** number. It is never told the right action. It learns which choices lead to more reward over time. A program that plays a board game, a robot learning to walk and a simulated trader all fit this pattern.

The hard part is that rewards come late. A game move might only be judged good or bad twenty moves later, so the learner has to work out which earlier choice deserves credit. RL also plays a growing role in how chat assistants are polished after pre-training, which Level 6 covers. At the time of writing (December 2026), RL against automatically checkable answers, such as maths problems and code tests, is also how reasoning models are trained (lesson 34).

## A map from problem to type

| Problem | Type | Data you need |
|---|---|---|
| Predict a house price | Supervised, regression | Past sales with prices |
| Decide whether a transaction is fraud | Supervised, classification | Transactions labelled fraud or not |
| Group customers by behaviour | Unsupervised, clustering | Customer records, no labels |
| Reduce 200 columns to 2 for a chart | Unsupervised, dimensionality reduction | The columns |
| Predict the next word | Self-supervised | Raw text |
| Teach an agent to play a game | Reinforcement | A simulator with a score |

<details markdown="1">
<summary>Predict first, then reveal: which type is a movie recommendation?</summary>

It depends on how you frame it. If you predict the star rating a user would give, that is supervised regression, with past ratings as labels. If you group users with similar tastes without any ratings, that is unsupervised. If the system learns from whether you clicked what it showed, and chooses what to show next to keep you watching, that has an RL flavour. Real products often combine all three. The skill is to state the framing explicitly before choosing a model.

</details>

## Mixing the types

Real systems rarely use only one. A modern chat assistant is first trained with self-supervised learning on a vast amount of text. It is then tuned on labelled examples of good conversations, which is supervised learning. Finally it is refined with feedback that rates its answers, or with automatically checkable rewards such as passing code tests, using reinforcement learning ideas. A recommender might cluster users (unsupervised), predict ratings (supervised) and then learn from clicks (reinforcement). When you meet a new system, ask which feedback signal shaped each stage. That question is more useful than memorising names.

## Choosing in practice

Ask three questions. What is the output: a number, a category, a group or a sequence of actions? Do I have labels, and who made them? Is there a clear score I can compute automatically? If you have labels, start with supervised learning. If the data is huge and unlabelled but contains its own structure, as text does, think self-supervised.

Every type above relies on the same raw material: rows of data, with inputs and sometimes labels. The next lesson looks at that raw material closely, including how to split it so that you can tell honestly whether a model works.
