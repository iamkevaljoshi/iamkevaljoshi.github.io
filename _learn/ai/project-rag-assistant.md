---
last_modified_at: 2026-12-24
title: "Project: build a RAG assistant over your own documents"
seo_title: "Project: build a RAG assistant over your own documents"
description: "Build a free, local RAG assistant: chunk markdown files, embed them with sentence-transformers, search with numpy, answer with citations, and measure recall@3."
track: ai
level: 6
order: 38
minutes: 25
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you have a working question-answering assistant over your own markdown files that cites its sources, plus a golden set that measures whether retrieval finds the right chunk."
prereq: "Lessons 19, 35, 36 and 37 of this track, Python 3.10 or later, and about 3 GB of free disk space."
terms:
  - { t: "Golden set", d: "A small list of real questions, each with the document and phrase that should be retrieved, used to measure the system." }
  - { t: "recall@k", d: "The share of golden questions for which a correct chunk appears in the top k retrieved results." }
  - { t: "Normalised embedding", d: "A vector scaled to length 1, so the dot product of two of them equals their cosine similarity." }
  - { t: "Ollama", d: "A free tool that runs open-weight language models locally and serves them on http://localhost:11434." }
mistake: "Judging the assistant by reading one or two good-looking answers. A fluent answer can hide a retrieval miss. Measure recall@3 on a golden set first, then read the failures."
try_it:
  - "Install the packages with `pip install sentence-transformers numpy`, then install Ollama from ollama.com and run `ollama pull llama3.2` (or any small instruct model you prefer)."
  - "Create a `docs/` folder and put in 3 to 6 markdown files with headings. Your own notes, a project README or a policy document all work."
  - "Save the code below as `rag.py` in the folder that contains `docs/`. Run `python rag.py` and check that it reports a chunk count."
  - "Ask five questions whose answers you know. For each, read the printed sources before you read the answer."
  - "Write `golden.json` with 10 questions (format below), run `python rag.py eval`, and record dense and hybrid recall@3."
  - "Look at every miss. Change one thing (chunk size, overlap, heading prefix, top_k), rerun the evaluation, and keep the change only if recall improves."
  - "Optional: replace `ask_ollama` with a function that calls a hosted API, and confirm the retrieval numbers do not change."
quiz:
  - q: "Why does the code normalise the embeddings?"
    options:
      - "So the dot product of two vectors equals their cosine similarity, which makes ranking a single matrix product"
      - "To make the vectors shorter so they use less disk"
      - "Because the language model requires unit vectors"
      - "To translate the text into English"
    answer: 0
    why: "With unit-length vectors, `index @ query` is cosine similarity, so one numpy matrix-vector product ranks every chunk. The other answers confuse normalisation with compression or with a model requirement."
  - q: "Dense recall@3 is 0.6 and hybrid recall@3 is 0.8 on your 10-question golden set. What is the fairest conclusion?"
    options:
      - "Hybrid is proven better for all data"
      - "Hybrid helped on these 10 questions, which is a small sample, so check more questions and read the misses"
      - "The language model is better with hybrid"
      - "Dense search is broken"
    answer: 1
    why: "Ten questions give a rough signal, not proof, and one question changes the score by 0.1. Recall measures retrieval only; it says nothing about the generation step."
  - q: "The assistant gives a confident, wrong answer. The correct chunk was not in the top 3. Where is the fix?"
    options:
      - "In the generation prompt, by adding 'be more careful'"
      - "By using a larger language model"
      - "By raising the temperature"
      - "In retrieval: chunking, hybrid search, reranking or the embedding model"
    answer: 3
    why: "The model never saw the right passage, so no prompt can recover it. A larger model would only be more fluent about the wrong sources."
  - q: "What does the prompt instruct the model to do when the sources do not contain the answer?"
    options:
      - "Guess from its training data"
      - "Ask the user to rephrase"
      - "Return the closest source unchanged"
      - "Say it does not know based on the documents"
    answer: 3
    why: "An explicit escape hatch reduces invented answers. It is not perfect, so test it with a question whose answer is not in your documents."
go_deeper:
  - { title: "Retrieval-augmented generation: chunking, hybrid search and reranking", url: "/learn/ai/retrieval-augmented-generation/", why: "the theory behind each stage you just built" }
  - { title: "Vector search for RAG: pgvector vs MongoDB Atlas vs a vector database", url: "/blog/2026/11/vector-search-pgvector-vs-mongodb-atlas-vs-vector-database/", why: "what to use when numpy is no longer enough" }
  - { title: "Next lesson: Tool calling and structured output", url: "/learn/ai/tool-calling/" }
---
## The brief

You have a pile of documents and a question you keep asking yourself: "where did I write that down?" Build an assistant that answers from those documents, says which file each answer came from, and admits when the documents do not say.

Everything is free and local:

- **Embeddings:** `sentence-transformers` with the `all-MiniLM-L6-v2` model. It downloads once (about 90 MB) and runs on a CPU.
- **Index:** a numpy matrix. For a few thousand chunks you do not need a vector database.
- **Generator:** a small model served by Ollama on your own machine. A hosted API is optional (the last try-it step).

The retrieval half runs on a free Colab CPU runtime too. Ollama is easiest on a laptop. At the time of writing (December 2026), model names and sizes in Ollama's library change often, so `llama3.2` below is only an example: use any small instruct model you have pulled.

## Step 1: the design

| Stage | Choice | Why |
|---|---|---|
| Chunk | Split at markdown headings, then 120 words with 20 overlap | Keeps topics together, as in lesson 36 |
| Embed | Normalised MiniLM vectors, heading prepended | Dot product is cosine similarity |
| Search | Dense, plus optional BM25 fused by RRF | Hybrid covers exact terms and paraphrase |
| Generate | Ollama chat endpoint, temperature 0 | Local, deterministic enough to compare runs |
| Cite | Number the sources, ask for `[1]` style citations, print them | Answers become checkable |
| Measure | recall@3 on a golden set | Tells you if retrieval works |

## Step 2: the code

Save this as `rag.py`. Put your markdown files in a `docs/` folder beside it.

```python
"""Local RAG assistant: chunk -> embed -> search (dense, optional hybrid) -> answer with citations."""
import json
import math
import re
import sys
import urllib.request
from pathlib import Path

import numpy as np

DOCS_DIR = Path("docs")
CHUNK_WORDS = 120      # target chunk size in words
OVERLAP_WORDS = 20     # words shared between neighbouring chunks
EMBED_MODEL = "all-MiniLM-L6-v2"
OLLAMA_MODEL = "llama3.2"   # any model you have pulled with `ollama pull`


# ---------- 1. Load and chunk ----------
def split_sections(text):
    """Split a markdown file into (heading, body) pairs at '#' headings."""
    sections, heading, lines = [], "", []
    fence, in_fence = "`" * 3, False
    for line in text.splitlines():
        if line.lstrip().startswith(fence):
            in_fence = not in_fence   # '#' lines inside code fences are not headings
        if line.startswith("#") and not in_fence:
            if lines:
                sections.append((heading, "\n".join(lines).strip()))
            heading, lines = line.lstrip("# ").strip(), []
        else:
            lines.append(line)
    if lines:
        sections.append((heading, "\n".join(lines).strip()))
    return [(h, b) for h, b in sections if b]


def chunk_words(text, size=CHUNK_WORDS, overlap=OVERLAP_WORDS):
    words = text.split()
    if len(words) <= size:
        return [" ".join(words)]
    step = size - overlap
    chunks = []
    for start in range(0, len(words), step):
        chunks.append(" ".join(words[start:start + size]))
        if start + size >= len(words):
            break
    return chunks


def load_chunks(docs_dir=DOCS_DIR):
    chunks = []
    for path in sorted(Path(docs_dir).glob("**/*.md")):
        for heading, body in split_sections(path.read_text(encoding="utf-8")):
            for piece in chunk_words(body):
                # Prepend the heading so each chunk carries its own context.
                chunks.append({"source": path.name, "heading": heading,
                               "text": f"{heading}\n{piece}"})
    return chunks


# ---------- 2. Embed and index ----------
def make_embedder():
    from sentence_transformers import SentenceTransformer
    model = SentenceTransformer(EMBED_MODEL)
    return lambda texts: model.encode(texts, normalize_embeddings=True)


def build_index(chunks, embed):
    # With unit-length vectors, dot product == cosine similarity.
    return np.asarray(embed([c["text"] for c in chunks]), dtype=np.float32)


def dense_rank(query, index, embed):
    q = np.asarray(embed([query]), dtype=np.float32)[0]
    return np.argsort(-(index @ q))          # best chunk index first


# ---------- 3. Optional keyword search (BM25) and hybrid fusion ----------
def tokenise(text):
    return re.findall(r"[a-z0-9]+", text.lower())


class BM25:
    def __init__(self, texts, k1=1.5, b=0.75):
        self.docs = [tokenise(t) for t in texts]
        self.k1, self.b = k1, b
        self.avgdl = sum(len(d) for d in self.docs) / len(self.docs)
        n = len(self.docs)
        df = {}
        for d in self.docs:
            for w in set(d):
                df[w] = df.get(w, 0) + 1
        self.idf = {w: math.log(1 + (n - c + 0.5) / (c + 0.5)) for w, c in df.items()}

    def scores(self, query):
        out = np.zeros(len(self.docs))
        for i, d in enumerate(self.docs):
            for w in set(tokenise(query)):
                f = d.count(w)
                if f:
                    norm = f + self.k1 * (1 - self.b + self.b * len(d) / self.avgdl)
                    out[i] += self.idf[w] * f * (self.k1 + 1) / norm
        return out


def rrf(rankings, k=60):
    """Reciprocal rank fusion: score = sum of 1/(k + rank), ranks start at 1."""
    score = {}
    for ranking in rankings:
        for rank, idx in enumerate(ranking, start=1):
            score[int(idx)] = score.get(int(idx), 0.0) + 1.0 / (k + rank)
    return sorted(score, key=score.get, reverse=True)


def retrieve(query, chunks, index, embed, bm25=None, top_k=3):
    ranking = dense_rank(query, index, embed)
    if bm25 is not None:
        keyword_ranking = np.argsort(-bm25.scores(query))
        ranking = rrf([ranking, keyword_ranking])
    return [int(i) for i in ranking[:top_k]]


# ---------- 4. Generate with citations ----------
PROMPT = """Answer the question using only the numbered sources below.
Cite the sources you use like [1] or [2]. If the sources do not contain the
answer, say "I don't know based on the documents."

{sources}

Question: {question}"""


def build_prompt(question, chunks, ids):
    sources = "\n\n".join(
        f"[{n}] ({chunks[i]['source']})\n{chunks[i]['text']}" for n, i in enumerate(ids, 1))
    return PROMPT.format(sources=sources, question=question)


def ask_ollama(prompt, model=OLLAMA_MODEL):
    body = json.dumps({"model": model, "stream": False,
                       "messages": [{"role": "user", "content": prompt}],
                       "options": {"temperature": 0}}).encode()
    req = urllib.request.Request("http://localhost:11434/api/chat", data=body,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as resp:
        return json.loads(resp.read())["message"]["content"]


# ---------- 5. Evaluate: recall@k on a golden set ----------
def recall_at_k(golden, chunks, index, embed, bm25=None, k=3):
    hits = 0
    for item in golden:
        ids = retrieve(item["question"], chunks, index, embed, bm25, top_k=k)
        if any(chunks[i]["source"] == item["source"] and item["must_contain"].lower()
               in chunks[i]["text"].lower() for i in ids):
            hits += 1
    return hits / len(golden)


if __name__ == "__main__":
    chunks = load_chunks()
    embed = make_embedder()
    index = build_index(chunks, embed)
    bm25 = BM25([c["text"] for c in chunks])
    print(f"{len(chunks)} chunks indexed.")
    if len(sys.argv) > 1 and sys.argv[1] == "eval":
        golden = json.loads(Path("golden.json").read_text())
        print("dense  recall@3:", recall_at_k(golden, chunks, index, embed, None))
        print("hybrid recall@3:", recall_at_k(golden, chunks, index, embed, bm25))
    else:
        while True:
            q = input("\nQuestion (empty to quit): ").strip()
            if not q:
                break
            ids = retrieve(q, chunks, index, embed, bm25)
            print(ask_ollama(build_prompt(q, chunks, ids)))
            print("\nSources:", ", ".join(f"[{n}] {chunks[i]['source']} / {chunks[i]['heading']}"
                                          for n, i in enumerate(ids, 1)))
```

A few things worth reading closely:

- `chunk_words` advances by `size - overlap` words and stops once a chunk reaches the end, so no tiny trailing chunk is produced.
- `build_index` returns an `(n_chunks, 384)` float32 matrix for this model. `dense_rank` is one matrix-vector product and an `argsort`.
- `rrf` is the fusion from lesson 36, returning chunk indices best first.
- `ask_ollama` calls Ollama's local HTTP chat endpoint with `stream` off. It needs the Ollama app or server running. If you see a connection error, start Ollama and check that you have pulled the model.
- The embedding model truncates very long inputs (its limit is around 256 word pieces), which is one reason chunks are kept near 120 words.

## Step 3: ask questions

```bash
pip install sentence-transformers numpy
python rag.py
```

The first run downloads the embedding model. Ask questions and, before reading the answer, read which sources were retrieved. If the right source is absent, you have found a retrieval problem, and that is the interesting kind.

## Step 4: the golden set

Create `golden.json` with 10 questions. Each says which file should supply the answer and a phrase that must appear in the retrieved chunk:

```json
[
  {"question": "How long do I have to ask for a refund?",
   "source": "refunds.md", "must_contain": "30 days"},
  {"question": "How much is express delivery?",
   "source": "shipping.md", "must_contain": "6 pounds"}
]
```

Write the questions the way a real user would, not by copying sentences from the documents, or you will only be testing keyword overlap. Include two or three paraphrased questions, one with an exact rare term, and one whose answer is not in your documents at all. Keep that last question out of `golden.json`: `recall_at_k` expects every row to have a `source` and a `must_contain`, and a row without them would crash it or count as a guaranteed miss. Put it in a separate list (a `negatives.txt` file is fine) and check the "I don't know" behaviour by hand, since recall@3 cannot score it.

Run:

```bash
python rag.py eval
```

You get dense and hybrid recall@3. A question counts as a hit if any of the top 3 chunks comes from the right file and contains the phrase.

## Step 5: improve one thing at a time

Read the misses and form a guess:

- Answer split across chunks: raise `CHUNK_WORDS` or `OVERLAP_WORDS`.
- Answer buried in a long section: lower `CHUNK_WORDS`.
- Chunk loses its subject: keep the heading prefix, or add a one-line document summary to each chunk (the idea behind contextual retrieval).
- Exact terms missed by dense search: hybrid should help.
- Right chunk at rank 5: raise `top_k` and add a reranker (a cross-encoder from `sentence-transformers` is the usual choice, check its current documentation).

Change one thing, rerun, and keep it only if the number improves.

## Step 6: what good looks like

- Answers always print their sources, and the sources are the files you expect.
- You can state recall@3 for dense and hybrid on your 10 questions.
- At least one deliberate "not in the documents" question returns "I don't know" rather than an invention.
- You can explain every constant in the code (chunk size, overlap, k=60, top_k).
- You changed something because a miss told you to, not because it felt right.

<details markdown="1">
<summary>Stretch question: what breaks first at 100,000 chunks?</summary>

The brute-force `index @ q` still works (100,000 × 384 floats is about 150 MB), but the BM25 class here loops in pure Python and will be slow, and rebuilding all embeddings on every start becomes annoying. Save the matrix with `np.save`, use a proper keyword engine, and move to an approximate nearest-neighbour index or a database. Also add metadata filters, since at that scale permissions and recency start to matter.

</details>

## The bridge

You have built the retrieval half of an agent: something that finds the right information. In the next level the model stops merely reading what you hand it and starts deciding what to fetch and which tools to call, beginning with tool calling and structured output.
