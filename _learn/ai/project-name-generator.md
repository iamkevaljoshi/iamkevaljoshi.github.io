---
last_modified_at: 2026-12-24
title: "Project: a name generator, from a count table to a neural network"
seo_title: "Project: a name generator, from counts to a neural net"
description: "Build a character-level name generator twice, as a NumPy bigram count table and as a small PyTorch network with an embedding table, then compare losses."
track: ai
level: 4
order: 24
minutes: 20
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you have a name generator built two ways, with train, validation and test losses you can compare, and you can explain why the neural net beats the count table."
prereq: "Lessons 17 to 19 and 21 of this course. A free Google Colab CPU runtime is enough."
terms:
  - { t: "Character-level model", d: "A language model whose tokens are single characters, so its vocabulary is tiny (here 27: 26 letters plus one boundary marker)." }
  - { t: "Boundary token", d: "A special token, here the full stop, that marks the start and end of every name so the model learns how names begin and finish." }
  - { t: "Context window (block size)", d: "How many previous characters the model sees when predicting the next one." }
  - { t: "Smoothing", d: "Adding a small count to every cell of a count table so that unseen pairs never get probability zero." }
  - { t: "Held-out loss", d: "The loss on names the model did not train on. It measures generalisation, which is the real goal." }
mistake: "Comparing the count table's loss on its own training names with the neural net's loss on validation names. Always score every model on the same held-out names, and look at the test set only once, at the end."
try_it:
  - "Download the names list and build the character vocabulary, with a full stop as the boundary token (setup code below)."
  - "Split the names 80/10/10 into train, validation and test sets, shuffled with a fixed seed."
  - "Part A: build the 27 by 27 bigram count table from the training names, add one to every cell, normalise each row, and compute the validation loss."
  - "Sample 10 names from the bigram model and write down what is wrong with them."
  - "Part B: train the PyTorch model with an embedding table and one hidden layer, printing train and validation loss every few thousand steps."
  - "Sample 10 names from the neural model and compare them with the bigram samples. Then compute the final test loss for both models, once."
  - "Fill in the comparison table and write three observations: which model wins, by how much, and what each model cannot see."
quiz:
  - q: "The bigram model's validation loss is higher than its training loss. What does that tell you?"
    options:
      - "The code has a bug"
      - "Smoothing has been applied twice"
      - "The model fits the names it counted slightly better than names it has not seen, which is normal"
      - "The validation set is too easy"
    answer: 2
    why: "A model always does a little better on data it was fitted to. A small gap is normal, and a large one signals overfitting. A bug is possible but is not the first explanation."
  - q: "A model that assigns equal probability to all 27 tokens has what loss?"
    options:
      - "27"
      - "0"
      - "1/27"
      - "ln 27, about 3.30"
    answer: 3
    why: "Each correct token gets probability 1/27, so the loss is −ln(1/27) = ln 27, about 3.30. The value 27 is the perplexity of that model, not its loss, which is the tempting mix-up."
  - q: "Why does the small neural network usually reach a lower loss than the bigram table?"
    options:
      - "It memorises the whole training set"
      - "It sees several previous characters, and its embeddings let similar characters share what is learned"
      - "It uses a different loss function"
      - "It is trained for longer on the test set"
    answer: 1
    why: "The bigram sees only one character. The network sees a window of three and can generalise across similar contexts. Memorisation would show up as a good training loss with a poor validation loss."
  - q: "When should you compute the loss on the test set?"
    options:
      - "After every training step, to track progress"
      - "Once, at the end, after all your choices are made"
      - "Before training, to set the learning rate"
      - "Never; validation is enough"
    answer: 1
    why: "If you tune against the test set it stops being an honest estimate of unseen data. Use validation for decisions and test for one final report."
go_deeper:
  - { title: "Neural Networks: Zero to Hero, the makemore lessons (Andrej Karpathy)", url: "https://karpathy.ai/zero-to-hero.html", why: "the video series this project follows: a bigram model first, then an MLP, same dataset" }
  - { title: "A Neural Probabilistic Language Model (Bengio et al., 2003)", url: "https://www.jmlr.org/papers/v3/bengio03a.html", why: "the paper that the embedding-plus-MLP design comes from" }
  - { title: "Tensors and PyTorch: thinking in shapes", url: "/learn/ai/tensors-and-pytorch/", why: "if the shapes in Part B feel unfamiliar" }
  - { title: "Next lesson: Tokenisation: how text becomes numbers", url: "/learn/ai/tokenisation/" }
---
## The brief

You will build a model that invents new, plausible-sounding first names. It reads about 32,000 real names and learns what letters tend to follow what. At the end it makes up names that are not in the list.

Both versions follow Andrej Karpathy's **makemore** series (the "Neural Networks: Zero to Hero" lessons). Part A is his count-table bigram model. Part B is a small multilayer perceptron with an embedding table, which follows the design of Bengio and colleagues (2003). The dataset is his `names.txt`. The code below is written fresh for this course, but the plan is his, so watch his videos for a deeper walkthrough.

**Environment:** a free Google Colab CPU runtime is enough. Everything finishes in a few minutes. A GPU is not needed. Colab normally has PyTorch installed already. On your own machine, `pip install torch numpy` first.

## Step 0: data and vocabulary

Run this once. It downloads the names, builds the vocabulary and splits the data.

```python
import random
import urllib.request

url = "https://raw.githubusercontent.com/karpathy/makemore/master/names.txt"
urllib.request.urlretrieve(url, "names.txt")
words = open("names.txt").read().split()
print(len(words), words[:5])

chars = sorted(set("".join(words)))
stoi = {c: i + 1 for i, c in enumerate(chars)}   # a..z become 1..26
stoi["."] = 0                                    # 0 is the boundary token
itos = {i: c for c, i in stoi.items()}
V = len(stoi)                                    # 27
print("vocab size", V)

random.seed(42)
random.shuffle(words)
n1, n2 = int(0.8 * len(words)), int(0.9 * len(words))
train_words, val_words, test_words = words[:n1], words[n1:n2], words[n2:]
print(len(train_words), len(val_words), len(test_words))
```

Every name gets a full stop at each end. "emma" becomes `. e m m a .`, so the model learns both how names start and when they stop.

## Part A: the bigram count table

A bigram model predicts the next character from only the previous one. Count every adjacent pair in the training names, then turn each row into probabilities. The 27 by 27 table has 729 numbers, and they are all the "parameters" there are.

```python
import numpy as np

def pairs(ws):
    for w in ws:
        s = ["."] + list(w) + ["."]
        for a, b in zip(s, s[1:]):
            yield stoi[a], stoi[b]

N = np.zeros((V, V))
for a, b in pairs(train_words):
    N[a, b] += 1

P = (N + 1) / (N + 1).sum(axis=1, keepdims=True)   # add-one smoothing, then normalise rows

def bigram_loss(ws):
    return float(-np.mean([np.log(P[a, b]) for a, b in pairs(ws)]))

print("uniform baseline:", np.log(V))
print("bigram train:", bigram_loss(train_words))
print("bigram val:  ", bigram_loss(val_words))

rng = np.random.default_rng(42)
for _ in range(10):
    out, ix = [], 0
    while len(out) < 30:
        ix = int(rng.choice(V, p=P[ix]))
        if ix == 0:
            break
        out.append(itos[ix])
    print("".join(out))
```

The loss is the average negative log-likelihood (lesson 21), in nats, over every pair in the names including the final full stop. The baseline to beat is a model that knows nothing: ln 27 = 3.296. For reference, Karpathy's walkthrough on this dataset reports a bigram loss of about 2.45 (measured on the whole set, so your held-out number may differ a little). Check that yours lands in that neighbourhood. With the seed and split above, a test run printed a bigram train loss of 2.455 and validation loss of 2.453.

Look at the samples. They have name-like pieces, such as plausible endings, but they wander, because each letter only sees the one before it. Some may be empty or absurdly long. The model cannot know that the name is already long or that it started with a certain sound. The add-one smoothing is a design choice you could revisit: try adding 0.1 instead and see which gives a better validation loss.

<details markdown="1">
<summary>Predict first, then reveal: how much better can a bigger context do?</summary>

Before running Part B, guess whether giving the model three characters of context will cut the loss by a few per cent or by something like 10 to 15 per cent. In Karpathy's makemore series, the equivalent move from bigram to a small MLP takes the loss from roughly 2.45 to around 2.2 or a little lower, which is about 10 per cent. The version of this project in this lesson measured 2.45 to about 2.13 on held-out names, a drop of roughly 13 per cent. That is a sizeable gain from such a small network, because three characters tell you a lot about what comes next in a name.

</details>

## Part B: a small neural network with an embedding table

Now give the model three characters of history (the **block size**). Each character is looked up in an embedding table (lesson 19), the three embeddings are joined end to end, and one hidden layer turns them into 27 scores (logits) for the next character. This is the Bengio-style design at toy scale.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F

torch.manual_seed(42)
block = 3

def build(ws):
    X, Y = [], []
    for w in ws:
        ctx = [0] * block
        for ch in w + ".":
            ix = stoi[ch]
            X.append(ctx)
            Y.append(ix)
            ctx = ctx[1:] + [ix]
    return torch.tensor(X), torch.tensor(Y)

Xtr, Ytr = build(train_words)
Xva, Yva = build(val_words)
Xte, Yte = build(test_words)
print(Xtr.shape, Ytr.shape)

class NameModel(nn.Module):
    def __init__(self, vocab, block, emb_dim=10, hidden=200):
        super().__init__()
        self.emb = nn.Embedding(vocab, emb_dim)
        self.net = nn.Sequential(
            nn.Linear(block * emb_dim, hidden),
            nn.Tanh(),
            nn.Linear(hidden, vocab),
        )

    def forward(self, x):                  # x: (batch, block) of integer ids
        e = self.emb(x)                    # (batch, block, emb_dim)
        return self.net(e.flatten(1))      # (batch, vocab) logits

model = NameModel(V, block)
print("parameters:", sum(p.numel() for p in model.parameters()))   # 11,897

steps, batch_size = 30000, 64
opt = torch.optim.AdamW(model.parameters(), lr=3e-3)
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=steps)

@torch.no_grad()
def loss_on(X, Y):
    return F.cross_entropy(model(X), Y).item()

for step in range(steps):
    ix = torch.randint(0, Xtr.shape[0], (batch_size,))
    loss = F.cross_entropy(model(Xtr[ix]), Ytr[ix])
    opt.zero_grad()
    loss.backward()
    opt.step()
    sched.step()
    if step % 5000 == 0 or step == steps - 1:
        print(step, "train", round(loss_on(Xtr, Ytr), 4), "val", round(loss_on(Xva, Yva), 4))
```

Walk through the shapes. A batch of 64 examples is a `(64, 3)` tensor of integers. The embedding turns it into `(64, 3, 10)`. `flatten(1)` joins the three 10-number vectors into one 30-number vector per example, giving `(64, 30)`. The hidden layer makes `(64, 200)`, and the output layer makes `(64, 27)`. `F.cross_entropy` applies the softmax and takes the negative log of the correct character's probability, and the mean of that over the batch is the same quantity as the bigram's NLL. So the numbers are directly comparable.

The model has 27×10 = 270 embedding parameters, 30×200+200 = 6,200 in the hidden layer, and 200×27+27 = 5,427 in the output layer: 11,897 in all, against 729 for the count table. The `print` of the parameter count should show exactly that.

Now sample from it, and score both models on the test set once.

```python
g = torch.Generator().manual_seed(2147483647)

@torch.no_grad()
def sample(n=10):
    for _ in range(n):
        ctx, out = [0] * block, []
        while len(out) < 30:
            probs = F.softmax(model(torch.tensor([ctx])), dim=-1)
            ix = torch.multinomial(probs, num_samples=1, generator=g).item()
            if ix == 0:
                break
            out.append(itos[ix])
            ctx = ctx[1:] + [ix]
        print("".join(out))

sample()

print("bigram test:", bigram_loss(test_words))
print("mlp test:   ", loss_on(Xte, Yte))
```

## Compare and reflect

Fill in a table like this with your own numbers.

| Model | Parameters | Train loss | Validation loss |
|---|---|---|---|
| Uniform guess | 0 | 3.296 | 3.296 |
| Bigram table | 729 | ? | ? |
| MLP, 3-character context | 11,897 | ? | ? |

In one run (Python 3.11, torch 2.2.2, numpy 1.26, CPU only) the bigram scored train 2.455, validation 2.453 and test 2.458, and the MLP scored train 2.105, validation 2.133 and test 2.132. The 30,000 training steps took about 40 seconds on a multi-core desktop CPU. Your numbers should be close, though other library versions can shift them. The expected shape of the result is a large drop from the uniform guess to the bigram, and a further smaller drop to the MLP. Treat the exact figures as yours to measure. If your MLP does not beat the bigram, check that you scored on the same names, that the loss is decreasing, and that the learning rate is not too high.

Then write three observations. Which sampled names look better, and why? Where do the names still go wrong? What can a three-character window not know? (A good answer: it cannot know how long the name already is, or what happened four characters ago.)

## What good looks like

- Both models are scored on the same validation names, with the test set used once at the end.
- The bigram loss sits well below 3.296 and the MLP is lower still.
- You can explain the 11,897 versus 729 parameter counts, and why more parameters helped here without the validation loss collapsing.
- Your samples are visibly more name-like from the MLP than from the bigram, and you can name one remaining flaw.
- You know which shape each tensor has at each step of `forward`.

<details markdown="1">
<summary>Stretch ideas</summary>

Try `block = 4` or `5`, a bigger embedding, or a hidden layer of 400, and watch the validation loss. Print the cosine similarity (lesson 19) between embedding rows, `model.emb.weight`, for pairs such as `a` and `e` versus `a` and `q`, and see whether vowels cluster. Add dropout to the hidden layer and see if the train and validation losses move closer. Each of these is a small experiment: change one thing, rerun, compare.

</details>

You have now built the whole pipeline in miniature: data, a vocabulary, a loss, a model, a held-out score and a sampler. Real language models do the same thing at enormous scale, with one important change to the front end. They do not use characters as tokens. The next level begins with how text is split into the subword tokens that GPT-style models actually read.
