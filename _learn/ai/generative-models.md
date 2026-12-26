---
last_modified_at: 2026-12-24
title: "Generative models: autoencoders, GANs and diffusion"
seo_title: "Generative models: autoencoders, GANs and diffusion"
description: "How models create new images and other data: autoencoders and VAEs, GANs, and diffusion, plus where autoregressive language models and multimodal models fit."
track: ai
level: 4
order: 23
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can explain the core idea of autoencoders, GANs and diffusion, work through one noising step by hand, and say how each relates to text generation."
prereq: "Lesson 15 on the training loop and lesson 21 on language models."
terms:
  - { t: "Generative model", d: "A model that learns the distribution of its training data well enough to produce new samples that look like it." }
  - { t: "Latent space", d: "The compressed, lower-dimensional space of numbers that a model uses to represent an item. Points in it can be decoded back into data." }
  - { t: "Autoencoder", d: "A network with an encoder that compresses an input to a small latent vector and a decoder that rebuilds the input from it." }
  - { t: "GAN (generative adversarial network)", d: "Two networks trained against each other: a generator that makes fakes and a discriminator that tries to tell fakes from real data." }
  - { t: "Diffusion model", d: "A model trained to remove noise. Generation starts from pure noise and removes it step by step until a sample appears." }
mistake: "Assuming one family is simply 'best'. Each trades off sample quality, diversity, training stability and speed. Match the model to the data type: diffusion for images and video, autoregressive transformers for text."
try_it:
  - "Run the NumPy snippet below and check the three noisy values 1.1, 1.0 and 0.69."
  - "Change the noise draw eps from 0.5 to -0.5 and predict the new value of x_t at abar = 0.64. Then check."
  - "Use the formula in the snippet to recover x0 from x_t and eps. Why can a trained model only estimate this, not compute it exactly?"
  - "Count the parameters in a 784 to 2 to 784 autoencoder (weights and biases)."
  - "For each task, decide which family fits best: sharp face photos from a small dataset, a text-to-image tool, a chat reply."
  - "Look at the generated outputs of any image tool you use and write down one failure you can spot (hands, text, counting)."
quiz:
  - q: "What is the key difference between a discriminative and a generative model?"
    options:
      - "A discriminative model maps inputs to labels, while a generative model learns to produce new examples of the data"
      - "Generative models need no data"
      - "Discriminative models cannot be neural networks"
      - "Generative models can only handle images"
    answer: 0
    why: "Discriminative models learn p(label | input), such as 'is this a cat?'. Generative models learn the data itself, so they can sample new items. Generative models also work for text, audio, code and more, not just images."
  - q: "Why is a plain autoencoder usually a poor generator if you decode a random latent vector?"
    options:
      - "It cannot compress images"
      - "Its decoder has no weights"
      - "Its latent space can have gaps, so random points may decode into nonsense"
      - "It only produces black images"
    answer: 2
    why: "A plain autoencoder is only trained to reconstruct what it has seen, so nothing keeps the latent space smooth. A variational autoencoder adds a penalty that encourages a continuous, well-behaved space that you can sample from."
  - q: "In a diffusion model, what is the neural network usually trained to do?"
    options:
      - "Tell real images from fakes"
      - "Compress each image to two numbers"
      - "Predict the next word"
      - "Predict the noise that was added to a corrupted image, so it can be removed"
    answer: 3
    why: "The forward noising process is fixed and needs no learning. The network learns the reverse step by predicting the noise. Telling real from fake is the discriminator's job in a GAN."
  - q: "Which is the best description of how a typical chat model generates text?"
    options:
      - "It denoises a block of random text"
      - "It plays a generator-versus-discriminator game"
      - "It samples one token at a time, each conditioned on the tokens before it"
      - "It decodes a single latent vector"
    answer: 2
    why: "Autoregressive generation repeats next-token prediction (lesson 21). Diffusion, GANs and VAEs are the families used for images and other continuous data, although there are research hybrids."
go_deeper:
  - { title: "Denoising Diffusion Probabilistic Models (Ho et al., 2020)", url: "https://arxiv.org/abs/2006.11239", why: "the paper that made diffusion practical" }
  - { title: "Generative Adversarial Networks (Goodfellow et al., 2014)", url: "https://arxiv.org/abs/1406.2661", why: "the original GAN paper, short and readable" }
  - { title: "Dive into Deep Learning: Generative adversarial networks", url: "https://d2l.ai/chapter_generative-adversarial-networks/index.html", why: "chapters on GANs with runnable code" }
  - { title: "Next lesson: Project: a name generator, from a count table to a neural network", url: "/learn/ai/project-name-generator/" }
---
## The problem: from labelling to creating

Every model so far answers a question about an input: is this spam, what is the house price, what comes next. Now ask for something different. Draw a cat that has never existed. Write a melody. The model must produce the data, not label it.

That is the job of a **generative model**. A discriminative model learns p(label | input). A generative model learns something about the data itself, enough to sample new items that look like they came from the training set. You already met one family: the language model of lesson 21 generates text by sampling one token at a time. This lesson covers the main families for images and other continuous data, and then connects them back.

## Autoencoders and VAEs

An **autoencoder** has two halves. The encoder squeezes an input (say a 784-pixel digit) down to a tiny vector, the **latent** code. The decoder tries to rebuild the original from that code. The loss is the reconstruction error, for example the mean squared error from lesson 7. If a 784-pixel image survives a trip through two numbers, those two numbers must capture its important structure. A 784 to 2 to 784 network has just 784×2+2 = 1,570 weights in the encoder and 2×784+784 = 2,352 in the decoder.

Autoencoders are useful for compression, denoising and anomaly detection (a poorly reconstructed input is unusual). They are weak generators, though. Nothing forces the latent space to be tidy, so a random latent point often decodes to junk.

The **variational autoencoder** (VAE; Kingma and Welling, 2013) fixes this. The encoder outputs a mean and a spread, so each input becomes a small cloud in latent space rather than a single point. An extra loss term, the KL divergence, pulls those clouds towards a standard bell curve. The result is a smooth, continuous space. Pick a random point from the bell curve, decode it, and you get a plausible new sample. VAE images tend to be blurry, but the idea of a learned latent space is everywhere in modern systems.

## GANs: a forger and a detective

A **generative adversarial network** (Goodfellow and colleagues, 2014) trains two networks against each other. The generator takes random noise and produces an image. The discriminator sees real images and the generator's fakes, and tries to say which is which. The discriminator learns to catch fakes. The generator learns from the discriminator's feedback to make better ones. In theory they improve together until fakes are indistinguishable from real data.

GANs produced the first strikingly sharp synthetic faces and were the leading image generators for several years. They are also hard to train. The two networks must stay in balance, and a common failure is mode collapse, where the generator learns to produce only a few convincing outputs and ignores the variety in the data. For this reason, and because diffusion proved easier to scale, GANs have largely given way to diffusion for general image generation, although they remain used where one fast forward pass matters.

## Diffusion: learning to remove noise

**Diffusion** (Sohl-Dickstein and colleagues, 2015; made practical by Ho and colleagues, 2020) starts from an easy observation. Destroying an image by adding noise is trivial. If a network can learn to reverse small amounts of destruction, you can start from pure noise and build an image.

The forward process mixes the clean data x₀ with random noise ε. At a step where a fraction ā of the original signal's variance remains:

x<sub>t</sub> = √ā · x₀ + √(1 − ā) · ε

```python
import numpy as np

x0, eps = 1.0, 0.5          # one "pixel" and one noise draw
for abar in [0.64, 0.36, 0.04]:
    xt = np.sqrt(abar) * x0 + np.sqrt(1 - abar) * eps
    print(abar, round(float(xt), 3))
```

| ā (signal left) | Weight on x₀ | Weight on ε | x<sub>t</sub> |
|---|---|---|---|
| 0.64 | 0.80 | 0.60 | 1.100 |
| 0.36 | 0.60 | 0.80 | 1.000 |
| 0.04 | 0.20 | 0.98 | 0.690 |

As ā falls, the data's share shrinks and the noise's share grows, until at ā near 0 nothing of the original remains. A real image has millions of such numbers, each noised at once.

The network is trained on one simple task: given the noisy x<sub>t</sub> and the step number, **predict the noise ε** (the loss is the mean squared error between the prediction and the true ε). Since x<sub>t</sub> = √ā·x₀ + √(1−ā)·ε, knowing ε lets you estimate x₀ with a bit of algebra: x₀ = (x<sub>t</sub> − √(1−ā)·ε) / √ā. At ā = 0.36 with ε = 0.5 and x<sub>t</sub> = 1.0, that gives (1.0 − 0.4) / 0.6 = 1.0. The network only estimates ε, so it can only estimate x₀, which is why generation proceeds in many small steps (often tens to a few hundred, fewer with faster samplers) instead of one jump.

<details markdown="1">
<summary>Predict first, then reveal: how does a text prompt steer the image?</summary>

The denoising network gets extra input: an embedding of the prompt text (lesson 19), produced by a separate text encoder. At every denoising step it predicts noise given both the noisy image and the prompt, so the noise it removes pushes towards images matching the prompt. A technique called classifier-free guidance (Ho and Salimans, 2021) strengthens this by mixing the predictions made with and without the prompt. Many systems also run diffusion in a compressed latent space produced by an autoencoder, which is far cheaper than working on raw pixels. That is "latent diffusion" (Rombach and colleagues, 2022), the design behind Stable Diffusion.

</details>

At the time of writing (December 2026), diffusion and its close relatives, such as flow-matching models, are the dominant approach for image and video generation, though the field changes quickly and some systems now use autoregressive or hybrid designs.

## Text: the autoregressive equivalent

Why not diffusion for text? Text is made of discrete tokens, and the next-token recipe works so well that it is the default. A large language model is a **generative model** in the same sense: it learns the distribution of text and samples from it, one token at a time, each conditioned on the previous ones. The factorisation is exact (the probability of a sentence is the product of next-token probabilities), and training is stable and scales. Research on diffusion for text exists, but at the time of writing it is not how the mainstream chat models are built.

## Multimodal models

Modern assistants accept images, audio and sometimes video as well as text. The common recipe is an encoder that turns the non-text input into vectors, such as a vision transformer for images (lesson 20), and a projection that places those vectors alongside the text tokens in one sequence, so the language model attends over both. Some systems can also produce images or speech, either by calling a separate generator or by generating the tokens of those media directly. The details differ between products and change fast, so treat any specific claim about "native" capabilities as something to check against current documentation.

## What to remember

- Discriminative models label data. Generative models learn to produce it.
- Autoencoders compress, VAEs add a smooth latent space, GANs pit a generator against a discriminator, and diffusion learns to undo noise.
- Diffusion trains by predicting added noise, which is a simple, stable regression task.
- Text generation is the autoregressive case of the same idea.

Enough theory. In the next lesson you will build a generator yourself: first from a table of counts, then from a small neural network, on a list of real names.
