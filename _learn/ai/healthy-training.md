---
last_modified_at: 2026-12-24
title: "Keeping training healthy: initialisation, normalisation and residual connections"
seo_title: "Healthy training: initialisation, normalisation, residuals"
description: "Why signals and gradients shrink or blow up in deep networks, and the standard fixes: initialisation, normalisation, residual connections, clipping and bf16."
track: ai
level: 3
order: 16
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can explain vanishing and exploding gradients, say why weights start at a scale of 1/√fan_in, and describe what normalisation, residual connections, clipping and mixed precision each protect against."
prereq: "Lesson 14 (backpropagation) and lesson 15 (the training loop)."
terms:
  - { t: "Vanishing gradient", d: "A gradient that shrinks towards zero as it travels back through many layers, so early layers barely learn." }
  - { t: "Exploding gradient", d: "A gradient that grows layer by layer until updates are huge and the loss becomes nan or infinite." }
  - { t: "Fan-in", d: "The number of inputs a neuron receives, which is the width of the previous layer in a fully connected network." }
  - { t: "LayerNorm", d: "Normalisation that rescales the values inside one example to mean 0 and variance 1, then applies a learned scale and shift." }
  - { t: "Residual connection", d: "A shortcut that adds a layer's input to its output, so the layer only has to learn a correction." }
mistake: "Fixing an unstable run by only lowering the learning rate. It can hide a bad initialisation or missing normalisation, and the model trains slowly forever."
try_it:
  - "Run the initialisation snippet below and record the three activation sizes."
  - "Change the depth from 10 layers to 30. Which scale still behaves?"
  - "Change the activation from np.tanh to a ReLU (np.maximum(0, ...)). What happens to the 1/sqrt(100) run?"
  - "Now try a scale of sqrt(2/100) with the ReLU. This is the 'He' initialisation."
  - "Normalise the vector (1, 2, 3, 6) by hand, then check against the lesson."
  - "Write down, for each of the six tools in this lesson, the failure it prevents."
quiz:
  - q: "Why are weights initialised with a standard deviation near 1/√fan_in rather than 1?"
    options:
      - "Because smaller numbers use less memory"
      - "So that all neurons start identical"
      - "To make the loss start at zero"
      - "So the variance of each layer's output stays roughly the same as its input, instead of growing with the number of inputs"
    answer: 3
    why: "A neuron adds up fan-in products, so its output variance grows with fan-in unless each weight is scaled down. Starting all weights identical would be harmful: neurons would learn the same thing."
  - q: "Which normalisation do transformers normally use, and why?"
    options:
      - "BatchNorm, because it averages over the batch for stable statistics"
      - "None, because attention is already normalised"
      - "LayerNorm (or a close relative), because it works per example and does not depend on batch size or sequence padding"
      - "BatchNorm, because language data has fixed shapes"
    answer: 2
    why: "LayerNorm uses statistics inside one example, so it behaves the same in training and generation and with any batch size. BatchNorm depends on other examples in the batch, which is awkward for variable-length text."
  - q: "What does a residual connection do for gradients?"
    options:
      - "It multiplies every gradient by the learning rate"
      - "It removes the need for backprop"
      - "It gives gradients a direct path back, because the derivative of x + f(x) always contains a 1"
      - "It stops gradients from reaching early layers"
    answer: 2
    why: "The shortcut adds 1 to the local derivative, so even if f's gradient is tiny the signal still reaches earlier layers. It does not replace backprop, and it helps rather than blocks gradient flow."
  - q: "A run is mostly fine, but occasionally one batch causes a huge gradient and the loss jumps. Which tool targets this directly?"
    options:
      - "A bigger network"
      - "Removing the optimiser"
      - "Gradient clipping, which rescales the gradient when its norm exceeds a limit"
      - "Training for more epochs"
    answer: 2
    why: "Clipping caps the size of any one update without changing its direction. More epochs or a bigger model would not stop a single bad batch from throwing the weights off."
go_deeper:
  - { title: "Dive into Deep Learning: Numerical stability and initialisation", url: "https://d2l.ai/chapter_multilayer-perceptrons/numerical-stability-and-init.html", why: "the variance derivation with plots" }
  - { title: "Karpathy: Neural Networks, Zero to Hero", url: "https://karpathy.ai/zero-to-hero.html", why: "the makemore lectures on initialisation, batch norm and activation statistics" }
  - { title: "Next lesson: Tensors and PyTorch: thinking in shapes", url: "/learn/ai/tensors-and-pytorch/" }
---
## The problem: a signal through fifty layers

Whisper a message down a line of fifty people. If each person repeats it at 90 percent of the volume, the last person hears nothing. If each repeats it at 110 percent, the last person is deafened. Deep networks have the same problem, in both directions, and it applies to the forward signal and to the gradient flowing back.

Multiplying fifty numbers slightly below 1 gives almost zero: 0.9⁵⁰ is about 0.005. Multiplying fifty numbers slightly above 1 explodes: 1.1⁵⁰ is about 117. A **vanishing gradient** means early layers receive almost no learning signal. An **exploding gradient** means the updates are enormous and the loss turns into `nan`. Both happen unless you design against them.

## Fix 1: initialise at the right scale

Weights start random. The scale matters. A neuron with `n` inputs adds up `n` products. If the weights have variance `Var(w)` and the inputs have variance `Var(x)`, the output variance is about `n · Var(w) · Var(x)`. To keep it the same as the input, you want `Var(w) = 1/n`, so a standard deviation of `1/√n`. Here `n` is the **fan-in**. This is LeCun initialisation (1998). Xavier/Glorot initialisation (2010) averages the fan-in and fan-out instead. For ReLU, which zeroes half the values, the fix is to double the variance: `√(2/n)`, often called He or Kaiming initialisation (2015).

Run ten tanh layers of 100 units at three scales:

```python
import numpy as np

rng = np.random.default_rng(0)
x0 = rng.normal(size=(256, 100))            # 256 examples, 100 features

for name, scale in [("0.01", 0.01), ("1.0", 1.0), ("1/sqrt(100)", 1 / np.sqrt(100))]:
    x = x0
    for _ in range(10):                      # ten tanh layers, 100 units each
        W = rng.normal(size=(100, 100)) * scale
        x = np.tanh(x @ W)
    slope = (1 - x**2).mean()                # average tanh slope at the last layer
    print(f"weight scale {name:12s} activation std {x.std():.2e}  mean slope {slope:.3f}")
```

The output (rounded):

| Weight scale | Activation std at layer 10 | Mean tanh slope | Verdict |
|---|---|---|---|
| 0.01 | about 9e-11 | 1.000 | Signal has vanished |
| 1.0 | about 0.96 | 0.083 | Saturated: values pinned near ±1, slope near 0, so gradients vanish |
| 1/√100 | about 0.22 | 0.952 | Alive and healthy |

The "too big" case surprises people. With tanh, huge sums are squashed to ±1, and the slope there is almost flat, so gradients die even though activations look large. Initialisation is the cheapest fix you will ever get.

## Fix 2: normalise

Even good initialisation drifts as training changes the weights. **Normalisation** layers re-centre and rescale values on the fly.

**LayerNorm** (Ba et al., 2016) works on one example at a time. Take the vector (1, 2, 3, 6). Its mean is 3 and its variance is 3.5. Subtract the mean and divide by the standard deviation (plus a tiny epsilon):

(1, 2, 3, 6) → (-1.069, -0.535, 0, 1.604)

Then a learned scale and shift let the network undo this if it wants. **BatchNorm** (Ioffe and Szegedy, 2015) instead normalises each feature across the examples in a batch. It works very well in image networks. But its results depend on batch composition, and it behaves differently at training and test time. For text, with variable lengths and small batches, that is awkward, so transformers use LayerNorm or close relatives (lesson 27).

## Fix 3: residual connections

A **residual connection** (He et al., 2015, ResNet) changes a layer from `y = f(x)` to `y = x + f(x)`. The layer now learns a correction to its input rather than a whole new representation. The gradient benefit is neat: the derivative of `x + f(x)` is `1 + f'(x)`. Even if `f'` is near zero, the gradient passes through at full strength. Picture a motorway running alongside the winding side roads: the gradient can always take the motorway. Residual connections are one reason networks with hundreds of layers train at all, and every transformer block uses them.

<details markdown="1">
<summary>Predict first, then reveal: 20 layers that each halve the gradient</summary>

Without shortcuts, the gradient at the first layer is multiplied by 0.5 twenty times: 0.5²⁰ ≈ 0.00000095, roughly one millionth. With residual connections the total gradient is a sum over paths, and one path (straight down the shortcuts) is always exactly 1, however small each layer's own contribution is, so the direct path still carries the full gradient of 1. The shortcut is not magic: it just ensures there is always one route where nothing shrinks.

</details>

## Fix 4: the smaller tools

- **Dropout** randomly switches off a fraction of activations during training (typically 10 to 50 percent), a regulariser from lesson 10. It is switched off at inference. Many large language model recipes use little or none.
- **Gradient clipping** rescales the gradient when its overall length exceeds a limit. A gradient (30, 40) has length 50; clipping to 1 gives (0.6, 0.8). Direction is kept, and one freak batch cannot fling the weights away.
- **Mixed precision** does most of the arithmetic in 16-bit numbers to save memory and time. Standard float16 can only represent values up to about 65,504, so large values overflow to infinity. **bf16** (bfloat16) keeps the same range as 32-bit floats but fewer digits of precision, which is why it is the common choice for training on modern hardware. Some quantities, such as the stored master weights and optimiser state, usually stay in 32-bit.

## A checklist when training misbehaves

1. Does the first loss match the chance level (lesson 15)? If not, look at initialisation and labels.
2. Are activations or gradients shrinking or growing across layers? Print their size per layer.
3. Is there normalisation and a residual path in a deep model?
4. Does the loss spike? Try clipping, and a lower peak learning rate with warmup.
5. Do you see `nan`? Suspect overflow, a log of zero, or a learning rate that is too high.

You now have the full conceptual toolkit. The next lesson turns it into practice: PyTorch, the library that handles tensors, autograd, and most of this machinery for you.
