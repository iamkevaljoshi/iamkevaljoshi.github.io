---
last_modified_at: 2026-12-24
title: "Project: build and train a tiny GPT"
description: "Write a character-level GPT in about 120 lines of PyTorch, train it on Tiny Shakespeare on a CPU, sample at three temperatures and count parameters."
track: ai
level: 5
order: 31
minutes: 30
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you can write, train and sample from a small decoder-only transformer, and say what each part of the code does in terms of the lessons in this level."
prereq: "Lessons 17 (PyTorch), 24 (the name generator project) and 25 to 30 of this level."
terms:
  - { t: "Character-level model", d: "A language model whose tokens are single characters, so the vocabulary is tiny and no tokeniser training is needed." }
  - { t: "Block size", d: "The context length: how many previous tokens the model sees when predicting the next." }
  - { t: "Cross-entropy loss", d: "The negative log of the probability the model gave to the correct next token, averaged over positions." }
  - { t: "Validation loss", d: "The same loss on held-out text, which shows whether the model generalises or just memorises." }
mistake: "Judging the model by its first samples or by training loss alone. Always compare validation loss with training loss, and remember that a tiny model will write Shakespeare-shaped nonsense, which is a success at this size."
try_it:
  - "Open a new Google Colab notebook (the free CPU runtime is fine) and run the install line in the first cell."
  - "Paste the code below into one cell and run it. Watch the training and validation loss fall from about 4.2."
  - "Read the printed parameter count and compare it with the formula in lesson 27."
  - "Read the three samples. Describe how they differ in spelling, punctuation and variety."
  - "Change n_layer to 2 and then to 6. Compare final validation loss and training time."
  - "Set block_size to 8. Does the model get worse? Explain it using what attention can see."
  - "Optional: switch the runtime to a free T4 GPU, raise n_embd to 384, n_head to 6, n_layer to 6 and block_size to 256, and train for longer."
quiz:
  - q: "Before training, the model assigns roughly equal probability to each of the 65 characters. What cross-entropy loss should you expect at step 0?"
    options:
      - "About 4.17, which is ln(65)"
      - "0"
      - "65"
      - "About 0.5"
    answer: 0
    why: "Uniform guessing gives probability 1/65 to the right character, so the loss is −ln(1/65) = ln(65) ≈ 4.17. If step 0 is far from this, something is wrong in the code, which makes this a useful sanity check."
  - q: "What would happen if you removed the causal mask from the training code?"
    options:
      - "The model could read the answer from future characters, so training loss would drop suspiciously and sampling would break"
      - "Training would be slower but otherwise identical"
      - "Nothing, because the labels are hidden anyway"
      - "The model would forget the vocabulary"
    answer: 0
    why: "Without the mask, position t can attend to position t+1, which is exactly its label. Training looks brilliant, but at generation time no future exists and the model is useless."
  - q: "You sample with temperature 0.5 and with 1.5. Which statement is likely true?"
    options:
      - "1.5 gives more repeated, safer text"
      - "0.5 gives more varied text with more spelling mistakes"
      - "Both give identical text for the same random seed"
      - "0.5 gives more conservative, repetitive text, and 1.5 gives more varied text with more errors"
    answer: 3
    why: "Low temperature sharpens the distribution, so the model picks likely characters. High temperature flattens it, so unlikely characters appear more often, which shows up as invented words and typos."
  - q: "Training loss keeps falling but validation loss starts rising. What is happening?"
    options:
      - "The learning rate is too low"
      - "The validation file is corrupted"
      - "The model is overfitting: it is memorising the training text"
      - "The model has finished and is perfect"
    answer: 2
    why: "A widening gap is the classic sign of overfitting (lesson 10). Remedies: more data, more dropout, a smaller model, or earlier stopping. Rising validation loss is never a sign of a finished model."
go_deeper:
  - { title: "Andrej Karpathy: nanoGPT", url: "https://github.com/karpathy/nanoGPT", why: "the compact, fast repository this project is modelled on, including its Shakespeare character example" }
  - { title: "Karpathy's Zero to Hero course", url: "https://karpathy.ai/zero-to-hero.html", why: "the 'Let's build GPT' lecture builds this model step by step" }
  - { title: "Build a Large Language Model (From Scratch), code repository", url: "https://github.com/rasbt/LLMs-from-scratch", why: "take this further with a fuller GPT-2 implementation" }
  - { title: "Next lesson: From base model to assistant: instruction tuning", url: "/learn/ai/instruction-tuning/" }
---
## The brief

You will build a GPT in miniature. It reads about one million characters of Shakespeare and learns to predict the next character. It will not understand anything. It will learn spelling, spacing, line breaks and the shape of a play, which is the same mechanism a frontier model uses on a vastly larger scale.

This project is based on Andrej Karpathy's **nanoGPT** and his "Let's build GPT" lecture, simplified to a single file. It uses a **character-level** vocabulary of 65 symbols, so there is no tokeniser to train. It runs on a CPU, but not quickly. In a test run of this exact code on an 8-core laptop CPU, 5,000 steps took about 50 minutes and ended with a validation loss of about 1.73. It was not timed on Colab, so expect tens of minutes on a free CPU runtime, and a few minutes on a free T4 GPU. If you are short of time, set `max_iters = 2000`: the same test run reached a validation loss of about 1.88 by step 2,000, still inside the range given below.

Everything here maps to a lesson: embeddings (19), next-token loss (21), attention and the mask (26), the block (27), sampling (28).

## Step 1: set up

In a Colab cell:

```text
!pip install torch
```

Colab usually has PyTorch already, so this will often say "already satisfied". The code downloads the Tiny Shakespeare text itself, from the public char-rnn repository that Karpathy's lecture uses. On a Mac with a python.org install of Python, if you see a certificate error (`CERTIFICATE_VERIFY_FAILED`), run the "Install Certificates.command" file that came with Python, or download `input.txt` by hand and read it from disk.

## Step 2: the full code

Put this in one cell. Read the comments. They are the lesson.

```python
import math
import urllib.request

import torch
import torch.nn as nn
from torch.nn import functional as F

# ---- configuration (small enough for a CPU) ----
batch_size = 32
block_size = 64          # context length in characters
n_embd = 64              # width d
n_head = 4               # heads, so head size = 16
n_layer = 4
dropout = 0.1
learning_rate = 1e-3
max_iters = 5000
eval_interval = 500
eval_iters = 50

torch.manual_seed(1337)
device = "cuda" if torch.cuda.is_available() else "cpu"

# ---- data: download, build a character vocabulary ----
url = "https://raw.githubusercontent.com/karpathy/char-rnn/master/data/tinyshakespeare/input.txt"
text = urllib.request.urlopen(url).read().decode("utf-8")
chars = sorted(set(text))
vocab_size = len(chars)
stoi = {c: i for i, c in enumerate(chars)}
itos = {i: c for c, i in stoi.items()}
encode = lambda s: [stoi[c] for c in s]
decode = lambda ids: "".join(itos[i] for i in ids)

data = torch.tensor(encode(text), dtype=torch.long)
n = int(0.9 * len(data))
train_data, val_data = data[:n], data[n:]

def get_batch(split):
    d = train_data if split == "train" else val_data
    ix = torch.randint(len(d) - block_size, (batch_size,))
    x = torch.stack([d[i : i + block_size] for i in ix])
    y = torch.stack([d[i + 1 : i + block_size + 1] for i in ix])  # shifted by one
    return x.to(device), y.to(device)

# ---- model ----
class CausalSelfAttention(nn.Module):
    def __init__(self):
        super().__init__()
        self.qkv = nn.Linear(n_embd, 3 * n_embd, bias=False)
        self.proj = nn.Linear(n_embd, n_embd)
        self.drop = nn.Dropout(dropout)
        mask = torch.tril(torch.ones(block_size, block_size))
        self.register_buffer("mask", mask.view(1, 1, block_size, block_size))

    def forward(self, x):
        B, T, C = x.shape
        q, k, v = self.qkv(x).split(n_embd, dim=2)
        # (B, T, C) -> (B, heads, T, head_size)
        q = q.view(B, T, n_head, C // n_head).transpose(1, 2)
        k = k.view(B, T, n_head, C // n_head).transpose(1, 2)
        v = v.view(B, T, n_head, C // n_head).transpose(1, 2)
        att = (q @ k.transpose(-2, -1)) / math.sqrt(k.size(-1))   # scores, scaled
        att = att.masked_fill(self.mask[:, :, :T, :T] == 0, float("-inf"))  # causal
        att = self.drop(F.softmax(att, dim=-1))
        y = (att @ v).transpose(1, 2).contiguous().view(B, T, C)  # join the heads
        return self.drop(self.proj(y))

class MLP(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(n_embd, 4 * n_embd),
            nn.GELU(),
            nn.Linear(4 * n_embd, n_embd),
            nn.Dropout(dropout),
        )

    def forward(self, x):
        return self.net(x)

class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.ln1 = nn.LayerNorm(n_embd)
        self.attn = CausalSelfAttention()
        self.ln2 = nn.LayerNorm(n_embd)
        self.mlp = MLP()

    def forward(self, x):
        x = x + self.attn(self.ln1(x))   # pre-norm, residual
        x = x + self.mlp(self.ln2(x))
        return x

class TinyGPT(nn.Module):
    def __init__(self):
        super().__init__()
        self.tok_emb = nn.Embedding(vocab_size, n_embd)
        self.pos_emb = nn.Embedding(block_size, n_embd)
        self.blocks = nn.Sequential(*[Block() for _ in range(n_layer)])
        self.ln_f = nn.LayerNorm(n_embd)
        self.lm_head = nn.Linear(n_embd, vocab_size, bias=False)
        self.apply(self._init)

    def _init(self, m):
        if isinstance(m, nn.Linear):
            nn.init.normal_(m.weight, mean=0.0, std=0.02)
            if m.bias is not None:
                nn.init.zeros_(m.bias)
        elif isinstance(m, nn.Embedding):
            nn.init.normal_(m.weight, mean=0.0, std=0.02)

    def forward(self, idx, targets=None):
        B, T = idx.shape
        pos = torch.arange(T, device=idx.device)
        x = self.tok_emb(idx) + self.pos_emb(pos)      # token + position
        x = self.ln_f(self.blocks(x))
        logits = self.lm_head(x)                        # (B, T, vocab_size)
        loss = None
        if targets is not None:
            loss = F.cross_entropy(logits.view(B * T, -1), targets.view(B * T))
        return logits, loss

    @torch.no_grad()
    def generate(self, idx, max_new_tokens, temperature=1.0):
        for _ in range(max_new_tokens):
            idx_cond = idx[:, -block_size:]             # crop to the context
            logits, _ = self(idx_cond)
            logits = logits[:, -1, :] / temperature     # last position only
            probs = F.softmax(logits, dim=-1)
            next_id = torch.multinomial(probs, num_samples=1)
            idx = torch.cat([idx, next_id], dim=1)
        return idx

model = TinyGPT().to(device)
print(f"parameters: {sum(p.numel() for p in model.parameters()):,}")

@torch.no_grad()
def estimate_loss():
    model.eval()
    out = {}
    for split in ("train", "val"):
        losses = torch.zeros(eval_iters)
        for k in range(eval_iters):
            xb, yb = get_batch(split)
            losses[k] = model(xb, yb)[1].item()
        out[split] = losses.mean().item()
    model.train()
    return out

# ---- train ----
optimizer = torch.optim.AdamW(model.parameters(), lr=learning_rate)
for it in range(max_iters + 1):
    if it % eval_interval == 0:
        l = estimate_loss()
        print(f"step {it}: train {l['train']:.3f}, val {l['val']:.3f}")
    xb, yb = get_batch("train")
    _, loss = model(xb, yb)
    optimizer.zero_grad(set_to_none=True)
    loss.backward()
    optimizer.step()

# ---- sample at three temperatures ----
start = torch.zeros((1, 1), dtype=torch.long, device=device)   # begin with token 0
for T in (0.5, 1.0, 1.5):
    out = model.generate(start, max_new_tokens=300, temperature=T)
    print(f"\n===== temperature {T} =====")
    print(decode(out[0].tolist()))
```

Token 0 is the newline character in this dataset, a neat way to start a fresh line.

## Step 3: read the output

**Step 0 loss.** You should see about 4.2. That is ln(65) = 4.17, the loss of guessing uniformly among 65 characters. If it is far off, a bug is hiding.

**Loss curve.** On this small configuration, expect loss to fall to somewhere around 1.7 to 2.0 within a few thousand steps. The exact numbers depend on the seed, hardware and settings, so treat them as a guide, not a target. If validation loss sits clearly above training loss and the gap grows, the model is starting to memorise.

**Parameter count.** The script prints it. By the formulas in lesson 27, with this configuration (d = 64, 4 layers, vocabulary 65, block size 64, untied output layer) you get about 0.21 million parameters, roughly 600 times fewer than GPT-2 small. Each block has 49,792 parameters. Check the printed value against your own sum.

**Samples.** At temperature 0.5 the text is steadier and more repetitive, with mostly real-looking words. At 1.0 it is more varied, with some invented words. At 1.5 you will see more typos and nonsense. This is the softmax effect from lesson 28, on 65 characters instead of 50,000 tokens.

Expect Shakespeare-shaped text: capitalised names followed by colons, short lines, plausible spellings. Expect meaning to be mostly absent. At 0.2 million parameters that is normal.

## Step 4: experiments

- **Depth.** Set `n_layer = 2`, then `6`. Compare validation loss and time.
- **Context.** Set `block_size = 8`. The model can only see eight characters, so it cannot learn longer patterns.
- **Remove the mask.** Comment out the `masked_fill` line. Training loss will drop quickly, because each position can read its own answer. Then sample: the text will be garbage. That is the causal mask, demonstrated.
- **Scale up.** On a free T4 GPU, try `n_embd = 384`, `n_head = 6`, `n_layer = 6`, `block_size = 256`, `batch_size = 64`, and a lower learning rate such as `3e-4`. This is close to Karpathy's "baby GPT" setup, with around 10 million parameters, and it writes noticeably better text.

## What good looks like

- Step 0 loss is close to 4.17, and falls steadily.
- You can point to the lines that implement scaled scores, the causal mask, the residual connections, pre-norm and the final projection to logits.
- You reported training and validation loss, not just the samples.
- You can explain why the samples change between temperatures 0.5 and 1.5.
- You have printed the parameter count and matched it to a hand calculation.
- You did at least one experiment and wrote one sentence on what it changed.

<details markdown="1">
<summary>Stretch question: what would you have to change to make this a "real" LLM?</summary>

Replace characters with a subword tokeniser (lesson 25), scale parameters and data by several orders of magnitude (lesson 29), use RoPE and grouped-query attention, add a KV cache for generation (lesson 30), and then post-train it to follow instructions (level 6). The core loop you wrote, predict the next token with a stack of attention and MLP blocks, stays the same.

</details>

## Where this leads

Your model continues text. Ask it a question and it will carry on with more Shakespeare, not answer. Turning a base model into an assistant is the subject of level 6, starting with instruction tuning.
