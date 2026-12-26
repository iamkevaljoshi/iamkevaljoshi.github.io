---
last_modified_at: 2026-12-24
title: "Embeddings: meaning as coordinates"
description: "How networks turn words, sentences and other items into lists of numbers where closeness means similarity, and how an embedding is just a learned lookup table."
track: ai
level: 4
order: 19
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can explain what an embedding is, compute cosine similarity by hand, and say why an embedding layer is a lookup table whose rows are learned."
prereq: "Lesson 5 on vectors and dot products, and lesson 13 on layers."
terms:
  - { t: "Embedding", d: "A dense vector of numbers that represents an item (a word, token, sentence, image or user) so that similar items sit close together." }
  - { t: "One-hot vector", d: "A vector with a single 1 and zeros everywhere else, one slot per item in the vocabulary. It identifies an item but says nothing about meaning." }
  - { t: "Cosine similarity", d: "The dot product of two vectors divided by the product of their lengths. It measures the angle between them: 1 means the same direction, 0 means unrelated." }
  - { t: "Embedding table", d: "A matrix with one row per vocabulary item. Looking up an item means reading its row. The rows are parameters, learned like any other weights." }
  - { t: "Distributional hypothesis", d: "The idea that words used in similar contexts have similar meanings. It is the basis of word2vec." }
mistake: "Thinking each dimension of an embedding has a human meaning, such as 'dimension 3 is animal-ness'. Individual dimensions are usually not interpretable. The meaning is in the geometry: distances and directions between vectors."
try_it:
  - "Run the NumPy snippet below and check that you get 0.983, 0.301 and 0.468."
  - "Change the vector for 'car' to [0.8, 0.3, 0.2]. Predict what happens to cosine(cat, car) before you run it."
  - "Add a fourth word, 'puppy', with numbers you choose so that it is closest to 'dog'. Check with the code."
  - "Multiply cat by 10 and recompute both the dot product and the cosine with dog. Which one changed, and why?"
  - "Write down the shape of an embedding table for a 50,000-token vocabulary and 768 dimensions, and work out how many parameters it holds."
  - "Open the TensorFlow Embedding Projector (projector.tensorflow.org) and search for a word you know. Do its neighbours make sense?"
quiz:
  - q: "A vocabulary has 10,000 words. Why is a one-hot vector a poor representation of meaning?"
    options:
      - "It is too short to hold a word"
      - "It contains decimal numbers, which models cannot use"
      - "Every pair of different words is equally far apart, so 'cat' is no closer to 'dog' than to 'tax'"
      - "It can only represent nouns"
    answer: 2
    why: "Any two different one-hot vectors have a dot product of 0, so they look equally unrelated. The tempting answer about length is wrong: one-hot vectors are actually very long (10,000 slots); the problem is that they carry no similarity."
  - q: "Two embeddings point in exactly the same direction, but one is three times longer. What is their cosine similarity?"
    options:
      - "3"
      - "1"
      - "0"
      - "0.33"
    answer: 1
    why: "Cosine divides out the lengths, so only direction matters, and the same direction gives 1. The raw dot product would be three times larger, which is why cosine is preferred when lengths vary."
  - q: "What is an embedding layer in a neural network, mechanically?"
    options:
      - "A fixed dictionary written by linguists"
      - "A row lookup in a matrix of learnable parameters, equivalent to multiplying a one-hot vector by that matrix"
      - "A layer that compresses a sentence into one word"
      - "A step that only runs after training has finished"
    answer: 1
    why: "The rows start random and are updated by backpropagation like any other weights. They are not hand-written, which is the common misconception, and they exist during training, not only after it."
  - q: "You search a database of support articles by embedding the question and finding the nearest article vectors. What can this find that keyword search often misses?"
    options:
      - "Articles that mean the same thing in different words, such as 'refund' versus 'get my money back'"
      - "Articles that contain the exact words typed"
      - "Articles written after the model was trained"
      - "Articles in any language, always perfectly"
    answer: 0
    why: "Embeddings place paraphrases near each other, so similarity search matches meaning. Exact-word matching is what keyword search already does well. Cross-language matching works only for models trained to support it, and never perfectly."
go_deeper:
  - { title: "Vector search for RAG: pgvector vs MongoDB Atlas vs a vector database", url: "/blog/2026/11/vector-search-pgvector-vs-mongodb-atlas-vs-vector-database/", why: "how embeddings are stored and searched in production" }
  - { title: "Efficient Estimation of Word Representations in Vector Space (Mikolov et al., 2013)", url: "https://arxiv.org/abs/1301.3781", why: "the word2vec paper" }
  - { title: "Dive into Deep Learning: word embedding (word2vec)", url: "https://d2l.ai/chapter_natural-language-processing-pretraining/word2vec.html", why: "a free, runnable treatment of the same ideas" }
  - { title: "Next lesson: Images and convolution: CNNs and transfer learning", url: "/learn/ai/cnns-and-transfer-learning/" }
---
## The problem: a computer has no idea what "cat" means

Imagine you must feed the word "cat" to a neural network. Networks do arithmetic, so the word has to become numbers. The simplest idea is to give every word in the vocabulary a slot, and write a 1 in the slot for "cat" and 0 elsewhere. With 10,000 words that is a vector of 10,000 numbers with a single 1. This is a **one-hot vector**.

It works as an identifier, but it is useless as a description. The dot product of any two different one-hot vectors is 0. To the network, "cat" is exactly as different from "dog" as it is from "mortgage". Everything the model learns about cats has to be learned again, separately, for dogs.

An **embedding** fixes this. Instead of a giant, mostly empty vector, each word gets a short, dense list of numbers (typically tens to thousands of them) placed so that similar words end up close together. Meaning becomes a position in space.

## Closeness as a number

Here are toy three-dimensional embeddings. Real ones are much larger, but the arithmetic is identical.

```python
import numpy as np

vec = {
    "cat": np.array([0.9, 0.1, 0.2]),
    "dog": np.array([0.8, 0.2, 0.3]),
    "car": np.array([0.1, 0.9, 0.7]),
}

def cosine(a, b):
    return a @ b / (np.linalg.norm(a) * np.linalg.norm(b))

for x, y in [("cat", "dog"), ("cat", "car"), ("dog", "car")]:
    print(x, y, round(float(cosine(vec[x], vec[y])), 3))
```

| Pair | Dot product | Cosine similarity |
|---|---|---|
| cat, dog | 0.80 | 0.983 |
| cat, car | 0.32 | 0.301 |
| dog, car | 0.47 | 0.468 |

By hand, the dot product of cat and dog is 0.9×0.8 + 0.1×0.2 + 0.2×0.3 = 0.72 + 0.02 + 0.06 = 0.80. **Cosine similarity** divides that by the lengths of the two vectors, so it measures only the angle between them. Cat and dog are nearly parallel (0.983). Car points elsewhere.

Why divide by length? A word that appears often might get a longer vector, and you do not want length to masquerade as similarity. Cosine ignores it. Many systems normalise all vectors to length 1, after which the dot product and the cosine are the same number.

<details markdown="1">
<summary>Predict first, then reveal: what is the cosine similarity of a vector with itself, and with its negative?</summary>

With itself it is exactly 1: the dot product equals the squared length, and you divide by the same squared length. With its negative it is −1, because the vectors point in opposite directions. Unrelated (perpendicular) vectors give 0. In practice, learned embeddings rarely show strongly negative values for unrelated words, so a score near 0 usually means "nothing in common".

</details>

## An embedding is a lookup table

Where do these numbers come from? Nobody writes them. An **embedding table** is a matrix `E` with one row per vocabulary item and `d` columns. To embed item number 1, you read row 1.

```python
E = np.array([[0.9, 0.1, 0.2],    # row 0: cat
              [0.8, 0.2, 0.3],    # row 1: dog
              [0.1, 0.9, 0.7]])   # row 2: car

one_hot = np.array([0, 1, 0])
print(one_hot @ E)   # [0.8 0.2 0.3]
print(E[1])          # [0.8 0.2 0.3], the same thing, much cheaper
```

Multiplying a one-hot vector by the matrix picks out one row. Frameworks skip the multiplication and just index the row, which is why `nn.Embedding` in PyTorch is a lookup. The rows are ordinary parameters. They start random, and backpropagation (lesson 14) nudges them so that the loss falls. If "cat" and "dog" appear in similar situations, the same pressure moves their rows the same way, and they drift together.

The resource accounting is worth knowing. A table for a 50,000-token vocabulary at 768 dimensions has 50,000 × 768 = 38.4 million parameters. In a small language model, that table can be a large fraction of all the weights.

## Where the idea came from

The linguist J. R. Firth wrote in 1957: "You shall know a word by the company it keeps." This is the **distributional hypothesis**. Words that appear among the same neighbours probably mean similar things.

**word2vec** (Mikolov and colleagues, 2013) turned this into a cheap training task. Give the model a word and ask it to predict the words around it (or the reverse). To do well, it must give similar vectors to words with similar neighbours. No human labels are needed: the text supplies its own answers. That is the same self-supervised trick that later powers language models (lesson 21).

The famous side effect was vector arithmetic. In the 2013 paper, king − man + woman landed near queen. It is a charming result, but treat it as a demonstration and not a guarantee. Standard analogy tests exclude the three input words from the answer, because otherwise the nearest vector is often one of them. Embeddings also absorb the biases in their training text. Bolukbasi and colleagues (2016) showed that word embeddings trained on news text encoded gender stereotypes about occupations.

## From words to sentences and search

A word2vec vector gives "bank" one point, whether it means a river bank or a building society. Modern models fix this with **contextual** embeddings: the vector for a word depends on the sentence around it. Transformers (level 5) produce these.

You can also embed a whole sentence or paragraph into one vector. Sentence-embedding models (the Sentence-BERT paper by Reimers and Gurevych, 2019, popularised the approach) are trained so that texts with the same meaning land close together. That enables **semantic search**: embed every document once, embed the query, and return the nearest vectors. "Get my money back" can find the article titled "Refund policy" even though they share no words. This is the retrieval half of retrieval-augmented generation (RAG), which lesson 36 builds in full.

Embeddings are not limited to text. Images, songs, products and users can all be given vectors, and "nearest neighbour" then means "similar look", "similar sound" or "similar taste".

## What to remember

- One-hot vectors identify items. Embeddings describe them.
- Similarity is geometry: use cosine similarity (or a dot product of normalised vectors).
- An embedding layer is a learned lookup table, one row per item.
- Dimensions are not individually meaningful, and analogies are a demo, not a law.

You now have a way to turn discrete things into numbers a network can use. The next lesson applies the same spirit to pixels: instead of looking up a vector, a small pattern detector slides across an image to find edges, then shapes, then objects.
