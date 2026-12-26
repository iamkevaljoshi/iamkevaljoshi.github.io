---
last_modified_at: 2026-12-24
title: "Tokenisation: how text becomes numbers"
description: "How language models split text into subword tokens with byte pair encoding, why tokens are not words, and why that explains odd failures and your bill."
track: ai
level: 5
order: 25
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can run byte pair encoding by hand on a short string, and explain why token counts drive cost, context limits and some famous model mistakes."
prereq: "Lesson 21 on next-token prediction and lesson 19 on embeddings."
terms:
  - { t: "Token", d: "A chunk of text, often a word piece, that the model reads and writes. Each token is an integer ID from a fixed vocabulary." }
  - { t: "Vocabulary", d: "The fixed list of all tokens a model knows. Typical sizes are tens of thousands to a few hundred thousand." }
  - { t: "Byte pair encoding (BPE)", d: "A method that builds a vocabulary by repeatedly merging the most frequent adjacent pair of symbols in a training text." }
  - { t: "Subword", d: "A piece smaller than a word but bigger than a character, such as `un`, `believ` and `able`." }
  - { t: "Special token", d: "A reserved token that carries structure rather than text, such as an end-of-text marker or a chat role marker." }
mistake: "Assuming a token is a word, or a character. Token boundaries come from statistics of the training text, so the same sentence can be 10 tokens in one tokeniser and 14 in another."
try_it:
  - "Open /tools/token-counter/ and paste a paragraph of English. Note the token count and divide the word count by it."
  - "Paste the same meaning in Hindi, or another language you read. Compare the token counts."
  - "Open tiktokenizer.vercel.app and type 'strawberry', then '1234567', then ' hello' with a leading space. Look at where the boundaries fall."
  - "Run the BPE code from this lesson, then change the text to 'low lower lowest' and predict the first merge before you run it."
  - "Write down which of these a tokeniser makes harder: counting letters, adding long numbers, reversing a word. Say why."
quiz:
  - q: "Why do modern language models use subword tokens rather than whole words?"
    options:
      - "A fixed vocabulary can still represent any text, including rare words and typos, by combining pieces"
      - "Words are too short to carry meaning"
      - "Subwords make the model understand grammar directly"
      - "Whole words cannot be turned into integers"
    answer: 0
    why: "Subwords give a bounded vocabulary with no 'unknown word' problem. Words can be turned into integers perfectly well, but a word-level vocabulary would be huge and would fail on anything it had not seen."
  - q: "In byte pair encoding, what decides which pair is merged next?"
    options:
      - "The pair that is most frequent in the training text right now"
      - "The pair that forms a real dictionary word"
      - "The pair at the start of the text"
      - "The longest pair"
    answer: 0
    why: "BPE is purely statistical: count adjacent pairs, merge the most common, repeat. It knows nothing about dictionaries or meaning, which is why some merges look odd."
  - q: "A model counts the letter 'r' in 'strawberry' wrongly. What is the best explanation?"
    options:
      - "The model cannot do arithmetic of any kind"
      - "The word was deleted from its training data"
      - "Language models ignore vowels and consonants"
      - "The model sees a few token IDs, not individual letters, so spelling is something it has to infer"
    answer: 3
    why: "The model receives chunks, so letters inside a chunk are not directly visible. Tool use or step-by-step spelling helps. The arithmetic explanation is tempting, but counting here fails because of the input representation."
  - q: "Your app sends the same text in two languages and the second costs more. What is the most likely reason?"
    options:
      - "The second text is longer in tokens because the tokeniser has fewer merges for that language"
      - "Providers charge extra for non-English text"
      - "The model thinks harder about unfamiliar languages"
      - "The characters take more bytes on the network"
    answer: 0
    why: "Pricing is per token, and a tokeniser trained mostly on English splits other scripts into more, smaller pieces. Network bytes are not what you are billed for."
go_deeper:
  - { title: "Token counter tool", url: "/tools/token-counter/", why: "paste text and see the count and the cost" }
  - { title: "Tiktokenizer", url: "https://tiktokenizer.vercel.app", why: "see the exact token boundaries for several real tokenisers" }
  - { title: "Karpathy's Zero to Hero course", url: "https://karpathy.ai/zero-to-hero.html", why: "includes a lecture that builds a GPT tokeniser from scratch" }
  - { title: "Next lesson: Attention: letting tokens look at each other", url: "/learn/ai/attention/" }
---
## The problem: the model only understands numbers

A neural network multiplies matrices. It cannot read "Hello". Something must turn text into integers on the way in and integers back into text on the way out. That something is the **tokeniser**, and it sits in front of every large language model (LLM) you will ever use.

You have three choices for the unit.

| Unit | Vocabulary size | Problem |
|---|---|---|
| Characters | Tiny (about 100 for English text, or 256 if you work on bytes) | Sequences get very long, so every step is expensive and patterns are hard to see |
| Whole words | Huge (hundreds of thousands) | Rare words, names, typos and new words are all "unknown" |
| **Subwords** | Moderate (tens of thousands to a few hundred thousand) | Frequent words stay whole, rare words split into reusable pieces |

Nearly every modern LLM uses subwords. A token is therefore *a chunk the tokeniser learned is common*, not a word.

## Byte pair encoding by hand

The most common recipe is **byte pair encoding** (BPE). It was a data compression trick, adapted for neural translation by Sennrich and colleagues in 2016, and later applied at the byte level in GPT-2. The training loop is short:

1. Start with every character as its own token.
2. Count every adjacent pair.
3. Merge the most frequent pair into a new token.
4. Repeat until you reach the vocabulary size you want.

Take the string `aaabdaaabac`.

| Step | Most frequent pair | New token | Text after merge |
|---|---|---|---|
| 0 | | | `a a a b d a a a b a c` (11 tokens) |
| 1 | `aa` (4 times, overlapping) | `Z` | `Z a b d Z a b a c` (9 tokens) |
| 2 | `Za` and `ab` tie at 2, take `Za` | `Y` | `Y b d Y b a c` (7 tokens) |
| 3 | `Yb` (2 times) | `X` | `X d X a c` (5 tokens) |

Eleven tokens became five, and we gained three vocabulary entries. Each merge trades a longer sequence for a bigger vocabulary. Here it is as code you can run and change:

```python
from collections import Counter

def merge(tokens, pair, new):
    out, i = [], 0
    while i < len(tokens):
        if i < len(tokens) - 1 and (tokens[i], tokens[i + 1]) == pair:
            out.append(new)
            i += 2
        else:
            out.append(tokens[i])
            i += 1
    return out

tokens = list("aaabdaaabac")
for new in ["Z", "Y", "X"]:
    counts = Counter(zip(tokens, tokens[1:]))
    pair = counts.most_common(1)[0][0]
    tokens = merge(tokens, pair, new)
    print(pair, "->", new, "".join(tokens), len(tokens))
```

To **encode** new text, the tokeniser replays the learned merges in order. To **decode**, it looks each ID up in the vocabulary and glues the pieces together.

Real tokenisers work on bytes (so any text, including emoji, can be represented) and split the text with a pattern first so merges do not cross word boundaries. The idea is the same.

## Tokens are not words

A common rule of thumb for English is about **0.75 words per token**, or roughly four characters per token. It is only a rule of thumb. Code, numbers, URLs and non-English text behave differently.

- A space usually belongs to the *next* word, so `hello` and ` hello` are different tokens.
- Capital letters matter: `Hello`, `hello` and `HELLO` can be different tokens.
- A tokeniser trained mostly on English has fewer merges for other scripts. Text in Hindi and many other languages often needs noticeably more tokens for the same meaning, depending on the tokeniser. More tokens means higher cost and less room in the context window.

This matters in three practical ways:

- **Cost.** APIs charge per token, input and output separately. The [token counter](/tools/token-counter/) shows the count for your text.
- **Context window.** The limit on how much text the model can consider is measured in tokens, not words.
- **Speed.** Generation produces one token at a time, so more tokens means a longer wait.

## Why some famous failures happen

Because the model sees token IDs, not letters:

- **Letter counting.** `strawberry` may arrive as pieces like `str`, `aw`, `berry` (the exact split depends on the tokeniser). The letters inside a piece are not directly visible. The model has to learn their spelling indirectly.
- **Arithmetic.** Long numbers are cut into chunks at odd places, so digits do not line up the way they do on paper. Tools, such as a calculator, fix this better than more training does.
- **Reversing or editing words.** Same cause.

None of these is a lack of intelligence. They are a side effect of the input format.

## Special tokens

The vocabulary also holds reserved tokens that are not text: an end-of-text marker that tells the model a document has finished, and in chat models, markers for who is speaking (system, user, assistant). You will meet these properly in the lesson on instruction tuning. For now, remember that the tokeniser and the model are a matched pair. Use the wrong tokeniser and the IDs mean nothing.

<details markdown="1">
<summary>Predict first, then reveal: the next merge on "low lower lowest"</summary>

Count pairs in `low lower lowest` (spaces count as characters, as `list()` keeps them). `lo` appears three times and `ow` appears three times. Both beat everything else, so the first merge is one of them. The code picks `lo` because it appears first, and the next merge is `lo` + `w`, giving `low`. After that, merges follow whatever repeats: ` low` (with its leading space), then ` lowe`. The pieces `er` and `est` occur only once each, so they are never merged. On a corpus this tiny, repeats decide everything. On a large corpus with many words ending in -er and -est, those endings would become tokens, and a word like `lowest` could end up as `low` + `est`. Frequent chunks win.

</details>

## Where this leads

Once text is a list of integers, each ID looks up a row in an embedding table (lesson 19) and the real work begins. The next question is how those vectors talk to each other. That is attention.
