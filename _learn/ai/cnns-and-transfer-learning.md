---
last_modified_at: 2026-12-24
title: "Images and convolution: CNNs and transfer learning"
seo_title: "Images and convolution: CNNs and transfer learning"
description: "How a convolutional network finds edges, shapes and objects with small sliding filters, and how to reuse a pretrained image model for your own task."
track: ai
level: 4
order: 20
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can compute a convolution by hand, explain why weight sharing and pooling help, and describe how to fine-tune a pretrained image model."
prereq: "Lessons 13 and 15 on layers and the training loop, and lesson 19 on embeddings."
terms:
  - { t: "Convolution", d: "Sliding a small grid of weights (a kernel) across an image and, at each position, multiplying and summing to produce one output number." }
  - { t: "Kernel (filter)", d: "The small grid of learnable weights, often 3×3, that acts as a pattern detector." }
  - { t: "Pooling", d: "Shrinking a feature map by keeping one number, usually the maximum, from each small block." }
  - { t: "Feature map", d: "The grid of outputs produced by one kernel, showing where its pattern was found." }
  - { t: "Transfer learning", d: "Starting from a model trained on a large dataset and adapting it to a new, usually smaller, task." }
mistake: "Training an image model from scratch on a few hundred photos. A pretrained model has already learned edges, textures and shapes from millions of images, so fine-tuning it usually beats starting from random weights."
try_it:
  - "Run the NumPy convolution below and confirm the output grid is three columns of 3, 3 and 0."
  - "Change the kernel to its transpose (rows become columns) and predict whether the output will be all zeros. Then check."
  - "Create a 5×5 image with a horizontal edge instead of a vertical one, and find a kernel that detects it."
  - "Work out how many weights a single fully connected neuron needs for a 224×224 colour image, and compare it with a 3×3×3 kernel."
  - "Open the CNN Explainer (poloclub.github.io/cnn-explainer) and watch one kernel slide across an image."
  - "Read the transfer-learning sketch below and write down which layers are frozen and which are trained."
quiz:
  - q: "A 3×3 kernel is applied at every position of a 224×224 image. How many weights does that kernel have, per input channel?"
    options:
      - "50,176"
      - "224"
      - "It depends on the image size"
      - "9"
    answer: 3
    why: "The same nine weights are reused at every position (weight sharing). That is why convolution is so parameter-efficient. The tempting answer, 50,176, is the number of pixels, which is what a fully connected layer would need per neuron."
  - q: "A kernel designed to detect vertical edges is slid over an image with a vertical edge in it. Where is its output largest?"
    options:
      - "Everywhere, equally"
      - "At the positions where the edge lies under the kernel"
      - "Only at the image corners"
      - "In flat regions with no edge"
    answer: 1
    why: "The kernel multiplies and sums, so it responds strongly when the local pattern matches its weights. In flat regions, a balanced edge kernel sums to roughly zero."
  - q: "Why does a CNN stack many layers instead of using one big kernel?"
    options:
      - "Every layer sees the whole image at once"
      - "Deeper networks always need less data"
      - "Early layers detect simple patterns like edges, and later layers combine them into textures, parts and objects"
      - "Pooling requires at least ten layers"
    answer: 2
    why: "The feature hierarchy comes from composing simple detectors. Each deeper layer sees a larger region of the original image. It is not true that depth reduces the data you need, and deeper networks are usually harder, not easier, to train."
  - q: "You have 800 labelled photos of your own product types. What is the best starting point?"
    options:
      - "Train a large CNN from random weights"
      - "Use a one-hot encoding of the pixel values"
      - "Collect 10 million photos first"
      - "Use a pretrained image model, replace its final layer, and fine-tune"
    answer: 3
    why: "A pretrained model already knows general visual features, so a small dataset is enough to teach it your categories. Random initialisation with only 800 images would overfit badly."
go_deeper:
  - { title: "Dive into Deep Learning: convolutional neural networks", url: "https://d2l.ai/chapter_convolutional-neural-networks/index.html", why: "runnable code for every concept here" }
  - { title: "Course: fast.ai Practical Deep Learning", url: "https://course.fast.ai", why: "a top-down, code-first route that fine-tunes pretrained image models in lesson one" }
  - { title: "An Image is Worth 16x16 Words (Dosovitskiy et al., 2020)", url: "https://arxiv.org/abs/2010.11929", why: "the vision transformer paper" }
  - { title: "Next lesson: Language models: predicting the next token", url: "/learn/ai/language-models-next-token/" }
---
## The problem: too many pixels, too much repetition

A modest 224×224 colour photo has 224 × 224 × 3 = 150,528 numbers. If you fed those into a plain fully connected layer (lesson 13), a single neuron would need 150,528 weights. A layer of 1,000 neurons would need over 150 million. That is wasteful for two reasons.

First, a cat's ear looks like a cat's ear whether it is top left or bottom right. A fully connected layer would have to learn the pattern separately at every position. Second, nearby pixels matter much more than distant ones: edges and textures are local.

A **convolutional neural network** (CNN) bakes both facts in. It uses a small pattern detector and slides it across the whole image, reusing the same weights everywhere.

## Convolution by hand

Take a 5×5 image where the left two columns are dark (0) and the right three are bright (1). There is a vertical edge between columns 1 and 2. Our **kernel** is a 3×3 grid with −1 on the left, 0 in the middle and +1 on the right: it responds when the right side is brighter than the left.

```python
import numpy as np

image = np.array([[0, 0, 1, 1, 1]] * 5)
kernel = np.array([[-1, 0, 1]] * 3)

out = np.zeros((3, 3))
for i in range(3):
    for j in range(3):
        patch = image[i:i + 3, j:j + 3]
        out[i, j] = (patch * kernel).sum()
print(out)
```

The output is a 3×3 grid in which every row reads `3 3 0`. Check one position by hand. At the top left, the patch is three rows of `0 0 1`. Multiply by the kernel and sum: each row gives 0×(−1) + 0×0 + 1×1 = 1, and three rows give 3. At the far right, the patch is all ones, and each row gives −1 + 0 + 1 = 0.

The edge lit up the first two columns of the output, where the patch straddled the edge, and the flat bright region gave 0. The output grid is a **feature map**: a picture of where the pattern was found. (A small technical note: deep learning libraries actually compute this "multiply and sum" without flipping the kernel, which mathematicians call cross-correlation. Everyone still says convolution.)

The key point: nobody designs the kernels in a CNN. The nine numbers are parameters, learned by gradient descent. A trained network discovers edge detectors on its own, because they help reduce the loss.

For a 3×3 kernel on a colour image, the kernel is really 3×3×3 (one grid per colour channel). A layer with 64 such kernels has 3×3×3×64 = 1,728 weights plus 64 biases, 1,792 parameters in total, no matter how big the image is. That is **weight sharing** at work.

<details markdown="1">
<summary>Predict first, then reveal: what happens to the output size?</summary>

A 3×3 kernel on a 5×5 image fits in 3 positions across and 3 down, so the output is 3×3. In general with no padding the output side is input − kernel + 1. Libraries let you add a border of zeros ("padding") to keep the size the same, and a "stride" larger than 1 to skip positions and shrink the output faster.

</details>

## Pooling and the feature hierarchy

After a convolution, a **pooling** step shrinks the map. Max pooling keeps the largest value in each 2×2 block:

```python
m = np.array([[1, 3, 2, 0],
              [4, 2, 1, 1],
              [0, 1, 5, 2],
              [2, 2, 3, 4]])
print(m.reshape(2, 2, 2, 2).max(axis=(1, 3)))   # [[4 2] [2 5]]
```

A 4×4 map becomes 2×2. Pooling cuts computation and makes the network care a little less about exactly where a feature sits. Many modern networks get the same shrinking effect from strided convolutions instead.

Stack many convolution, activation and pooling stages and a hierarchy appears. Early layers respond to edges and colour blobs. Middle layers combine them into textures and parts such as wheels, eyes and corners. Late layers respond to whole objects. Each deeper unit "sees" a larger patch of the original image. A final fully connected layer with softmax (lesson 9) turns the last features into class probabilities.

The history is short and dramatic. Yann LeCun's group used CNNs to read handwritten digits in the late 1980s and 1990s. In 2012 AlexNet (Krizhevsky, Sutskever and Hinton) won the ImageNet challenge by a wide margin on GPUs, the moment lesson 1 described. ResNet (He and colleagues, 2015) added the residual connections from lesson 16 and made very deep image networks trainable.

## Transfer learning: don't start from zero

Training a good image model from scratch takes millions of images and a lot of compute. You rarely need to. Features like edges and textures are general, so a model trained on a large dataset (often ImageNet) is a strong starting point for almost any photo task. This is **transfer learning**.

The usual recipe has two stages. Keep the pretrained body, replace the final layer with a new one sized for your classes, train only that layer first, and optionally unfreeze more layers and continue at a small learning rate (**fine-tuning**). A sketch in PyTorch with torchvision (this runs on a CPU for small datasets, and a free GPU makes it faster):

```python
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

weights = ResNet18_Weights.DEFAULT
model = resnet18(weights=weights)
preprocess = weights.transforms()      # the resize and normalisation it was trained with

for p in model.parameters():           # freeze the pretrained body
    p.requires_grad = False
model.fc = nn.Linear(model.fc.in_features, 5)   # new head for 5 classes, trainable
```

The sketch ran with torch 2.2.2 and torchvision 0.17.2, where the new head is the only trainable part, with 2,565 parameters (512 × 5 weights plus 5 biases). Then train with your usual loop (lesson 15), passing only the parameters that still require gradients to the optimiser. Two practical rules: use the same preprocessing the model was trained with, and judge the result on a held-out test set, not on training accuracy.

## Vision transformers

CNNs are no longer the only choice. The vision transformer (ViT; Dosovitskiy and colleagues, 2020) cuts an image into patches, treats each patch like a token, and applies the attention mechanism you will meet in level 5. With enough data and pretraining, transformers match or beat CNNs on many vision benchmarks, and most large multimodal models today use a transformer-based image encoder. CNNs remain popular where data, compute or latency are tight. The core idea you just learned, reusable local detectors arranged in a hierarchy, is still the best way to understand how a network sees.

## What to remember

- Convolution slides a small learnable kernel over an image and reuses its weights everywhere.
- Pooling shrinks maps, and depth builds a hierarchy from edges to objects.
- For small image datasets, fine-tune a pretrained model instead of training from scratch.

Images are grids. Text is a sequence, and the question there is different: given what you have read so far, what comes next? That question is the whole basis of a language model, and the next lesson starts from a table of counts.
