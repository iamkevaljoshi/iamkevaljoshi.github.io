---
last_modified_at: 2026-12-24
title: "The maths you actually need: vectors, slopes and probabilities"
seo_title: "The maths you need: vectors, slopes and probabilities"
description: "The minimum maths for machine learning, with numbers: dot products, matrix-vector products, slopes by nudging, the chain rule, softmax, logs and probabilities."
track: ai
level: 1
order: 5
minutes: 10
outcome: "By the end you can compute a dot product, a slope by nudging, a chain-rule product and a softmax by hand, and say what each is for."
prereq: "Lessons 1 to 4. School algebra is enough."
terms:
  - { t: "Vector", d: "An ordered list of numbers, such as the features of one example." }
  - { t: "Dot product", d: "Multiply two vectors element by element and add the results. Large when they point the same way." }
  - { t: "Derivative (slope)", d: "How much the output changes per tiny change in the input." }
  - { t: "Chain rule", d: "For a chain of functions, the overall slope is the product of the individual slopes." }
  - { t: "Probability distribution", d: "A list of non-negative numbers, one per outcome, that add up to 1." }
  - { t: "Softmax", d: "A function that turns any list of scores into a probability distribution." }
mistake: "Skipping the maths and then treating training as magic, or trying to learn all of calculus first. You need a small set of ideas, and you need to have computed each one with real numbers."
try_it:
  - "Compute the dot product of [1, 2, 3] and [4, 5, 6] by hand, then check it with numpy."
  - "Multiply the matrix [[1, 2], [3, 4], [0, 1]] by the vector [5, 6]. What shape is the result?"
  - "Pick f(x) = x squared. Estimate its slope at x = 5 by nudging x by 0.001."
  - "Compute softmax of [2, 1, 0] in numpy and confirm it sums to 1."
  - "Change the scores to [20, 10, 0] and predict, before running, what happens to the probabilities."
  - "Watch the first video of the 3Blue1Brown neural networks series for the geometry behind all of this."
quiz:
  - q: "What is the dot product of [1, 2, 3] and [4, 5, 6]?"
    options:
      - "15"
      - "21"
      - "32"
      - "[4, 10, 18]"
    answer: 2
    why: "1×4 + 2×5 + 3×6 = 4 + 10 + 18 = 32. The list [4, 10, 18] is the element-wise product, which is the step before adding up, and a dot product is a single number."
  - q: "You estimate a slope by computing (f(3.001) − f(3)) / 0.001 for f(x) = x². What do you get, and what does it mean?"
    options:
      - "About 9, because 3² is 9"
      - "About 6, because the output rises about 6 units per unit rise in x at that point"
      - "About 0.001, because the nudge is tiny"
      - "About 3, because x is 3"
    answer: 1
    why: "The slope of x² at x = 3 is 2x = 6, and the nudge gives 6.001. Nine is the function's value, not its slope."
  - q: "If y depends on u with slope 14, and u depends on x with slope 3, what is the slope of y with respect to x?"
    options:
      - "17"
      - "11"
      - "42"
      - "4.67"
    answer: 2
    why: "The chain rule multiplies slopes: 14 × 3 = 42. Adding them is the tempting mistake, but a nudge in x is amplified by 3 and then that result is amplified by 14."
  - q: "Softmax of [2, 1, 0] is about [0.665, 0.245, 0.090]. Which statement is true of any softmax output?"
    options:
      - "The largest input always gets probability 1"
      - "Each value is between 0 and 1 and they sum to 1"
      - "The values are the inputs divided by 3"
      - "Negative inputs give negative probabilities"
    answer: 1
    why: "Softmax exponentiates then normalises, so outputs are positive and total 1. The biggest score gets the biggest share, not all of it, unless the gap is huge."
go_deeper:
  - { title: "3Blue1Brown: Neural networks", url: "https://www.3blue1brown.com/topics/neural-networks", why: "the best visual explanation of vectors, gradients and backpropagation" }
  - { title: "Mathematics for Machine Learning (book)", url: "https://mml-book.github.io", why: "free textbook when you want depth" }
  - { title: "Next lesson: Project, train and evaluate your first model", url: "/learn/ai/project-first-model/" }
---
## The problem: a lot of maths looks like a wall

Machine learning textbooks open with pages of notation. You do not need most of it to understand how models learn. Six small ideas cover the whole of Levels 1 to 5, and you can check each one with a calculator. Later lessons add short "maths detail" boxes when something deeper helps, so you never need to study ahead.

## 1. Vectors and the dot product

A **vector** is a list of numbers. One house, described as [size, bedrooms, age], is a vector. The **dot product** of two vectors multiplies them position by position and adds up:

```
[1, 2, 3] · [4, 5, 6] = 1×4 + 2×5 + 3×6 = 4 + 10 + 18 = 32
```

Why care? Because a model's prediction is a dot product: features · weights + bias. And the dot product also measures similarity. Two vectors pointing the same way give a big positive number, perpendicular ones give zero, opposite ones give a negative number. A related measure, **cosine similarity**, divides the dot product by the two vector lengths so only direction counts. For [3, 4] and [4, 3] the dot product is 24, the lengths are both 5, and the cosine is 24 / 25 = 0.96, nearly identical. Level 4 uses this to compare the meaning of words.

## 2. Matrices as many dot products

A **matrix** is a grid of numbers. Multiplying a matrix by a vector means taking the dot product of each row with the vector:

```
[[1, 2],      [5, 6]   →   [1×5 + 2×6,  3×5 + 4×6,  0×5 + 1×6]   =   [17, 39, 6]
 [3, 4],
 [0, 1]]
```

The matrix has shape (3, 2): three rows, two columns. The vector has two numbers, so each row fits. The result has three numbers. The rule: **the inner sizes must match** and the outer sizes give the result's shape. A neural network layer is exactly this: one matrix times the input vector gives many outputs at once. Shape mistakes are the most common bug you will meet, so get used to checking them.

## 3. Slopes by nudging

A **derivative** tells you how sensitive the output is to the input. You do not need rules to find one. Nudge the input and see what happens:

```
slope ≈ (f(x + 0.001) − f(x)) / 0.001
```

For f(x) = x² at x = 3: f(3) = 9, f(3.001) = 9.006001, so the slope is about 6.001. Calculus gives the exact answer, 2x = 6, and the nudge agrees. Training works like this: if nudging a weight up makes the loss go up, move the weight down.

## 4. The chain rule: multiply the slopes

Often one quantity feeds another. Take y = (3x + 1)². Let u = 3x + 1, so y = u². At x = 2, u = 7. The slope of y with respect to u is 2u = 14. The slope of u with respect to x is 3. The **chain rule** says the overall slope is the product: 14 × 3 = 42. Check by nudging: x = 2.001 gives y = 49.042009, a rise of 0.042009 over 0.001, which is 42.009. Good.

A neural network is a long chain of such steps, so finding how the loss responds to a weight deep inside is a long product of local slopes. That is backpropagation, the subject of Level 3.

## 5. Probabilities, logs and exp

A **probability distribution** gives each possible outcome a number between 0 and 1, and the numbers add to 1. A classifier that is 90 percent sure of "cat" and 10 percent of "dog" outputs [0.9, 0.1].

Models usually produce raw scores, not probabilities, and scores can be any size or sign. **Softmax** converts them: raise e (about 2.718) to each score, then divide by the total.

```python
import numpy as np

scores = np.array([2.0, 1.0, 0.0])
exps = np.exp(scores)                # [7.389, 2.718, 1.0]
probs = exps / exps.sum()
print(probs.round(3), probs.sum())   # [0.665 0.245 0.09 ] 1.0
```

Two functions appear constantly. `exp(x)` makes everything positive and turns addition into multiplication. `log(x)` is its inverse: log(exp(2)) = 2. Logs turn long products of small probabilities into sums, which keeps the numbers manageable, and they give the loss function you will use for classification in Level 2.

## 6. Putting the numpy checks together

Run this once to confirm every number above:

```python
import numpy as np

a, c = np.array([1, 2, 3]), np.array([4, 5, 6])
print(a @ c)                                        # 32

W = np.array([[1, 2], [3, 4], [0, 1]])
v = np.array([5, 6])
print(W @ v, W.shape, v.shape)                      # [17 39  6] (3, 2) (2,)

f = lambda x: x ** 2
print((f(3.001) - f(3)) / 0.001)                    # about 6.001

g = lambda x: (3 * x + 1) ** 2
print((g(2.001) - g(2)) / 0.001)                    # about 42.009
```

<details markdown="1">
<summary>Predict first, then reveal: what does softmax of [20, 10, 0] give?</summary>

Almost [1, 0, 0]. The gaps are ten times bigger, so e^20 dwarfs e^10 and e^0. Softmax amplifies differences: the larger the gaps between scores, the more confident (peaked) the output. Shrinking the scores towards zero does the reverse and flattens the distribution. Lesson 28 uses exactly this idea to explain the "temperature" setting of chat models.

</details>

<details markdown="1">
<summary>Maths detail: why the nudge is not exact</summary>

For x², the nudge computes (3.001² − 3²) / 0.001 = 6.001, not 6. The extra 0.001 equals the size of the nudge, an error that shrinks as the nudge does. Real systems compute exact slopes automatically, and they use nudging only to check their work. We do the same in the project in Level 3.

</details>

## Where this leads

That is the toolkit: vectors for features and weights, slopes for knowing which way to adjust, the chain rule for deep stacks, and softmax for probabilities. Now put Lessons 1 to 5 to work. In the project you will load real data, split it honestly, train a model and measure whether it beats a trivial baseline.
