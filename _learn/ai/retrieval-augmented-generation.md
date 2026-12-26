---
last_modified_at: 2026-12-24
title: "Retrieval-augmented generation: chunking, hybrid search and reranking"
seo_title: "RAG: chunking, hybrid search and reranking"
description: "How RAG finds the right passages and puts them in the prompt: chunking, embeddings, hybrid keyword and vector search with RRF, reranking and citations."
track: ai
level: 6
order: 36
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can lay out a RAG pipeline stage by stage, fuse two rankings with reciprocal rank fusion by hand, and say where retrieval usually fails."
prereq: "Lesson 19 on embeddings and lesson 35 on context engineering."
terms:
  - { t: "RAG", d: "Retrieval-augmented generation: fetch relevant passages from your own data at question time and give them to the model with the question." }
  - { t: "Chunk", d: "A piece of a document, usually a few hundred words, that is embedded and retrieved as one unit." }
  - { t: "Hybrid search", d: "Combining keyword search (such as BM25) with vector search, then merging the two result lists." }
  - { t: "RRF", d: "Reciprocal rank fusion: merge rankings by summing 1 / (k + rank) for each list a document appears in." }
  - { t: "Reranker", d: "A second, slower model that rereads the top candidates together with the query and reorders them." }
mistake: "Blaming the language model when answers are wrong. Most RAG failures are retrieval failures: the right passage was never in the prompt. Measure retrieval separately, before you touch the prompt."
try_it:
  - "Take three documents you know well and write five questions whose answers are in them."
  - "Split each document at its headings, then into chunks of about 150 words with 20 words of overlap."
  - "Run the RRF code below, then change one rank and predict the new order before running it."
  - "For each question, write down which chunk should be retrieved. This becomes your golden set."
  - "Find a question with a rare exact term (a product code or error number) and note which search type, keyword or vector, would find it."
  - "Skim the vector search post linked below to see where indexes live in a real stack."
quiz:
  - q: "Why use RAG instead of simply fine-tuning on your documents?"
    options:
      - "Fine-tuning cannot be done on text"
      - "RAG lets you update knowledge by editing documents, show sources, and respect per-user permissions"
      - "RAG makes the model larger"
      - "RAG removes the need for any prompt"
    answer: 1
    why: "Retrieved text can be changed, cited and filtered per user at question time. Fine-tuning bakes knowledge into weights, where it is hard to update, cite or restrict. Fine-tuning does work on text; it just suits a different job."
  - q: "A user searches for error code 'E-4471'. Which search is most likely to find the right page?"
    options:
      - "Keyword search such as BM25, because it matches exact rare tokens"
      - "Dense vector search, because it understands meaning"
      - "Neither works with codes"
      - "A larger model"
    answer: 0
    why: "Embeddings capture meaning and can blur exact identifiers; keyword matching rewards rare exact terms. That is the reason for hybrid search, which covers both cases."
  - q: "In reciprocal rank fusion with k = 60, a document ranked 1st in one list and absent from the other scores about:"
    options:
      - "1.0"
      - "0.5"
      - "60"
      - "0.0164"
    answer: 3
    why: "The score is 1 / (60 + 1) = 0.0164. RRF scores are tiny on purpose because only their order matters. 1.0 or 0.5 would be what you get by treating rank as a raw probability, which RRF does not do."
  - q: "What does a reranker add that the first-stage retriever lacks?"
    options:
      - "It reads the query and each candidate passage together, so it can judge relevance more accurately, at higher cost per pair"
      - "It makes the index smaller"
      - "It replaces the language model"
      - "It stores the original documents"
    answer: 0
    why: "A first-stage retriever embeds query and chunk separately, so it is fast but coarse. A cross-encoder reranker looks at them jointly, which is more accurate but too slow to run over the whole corpus, so it only reorders the top candidates."
go_deeper:
  - { title: "Retrieval-augmented generation for knowledge-intensive NLP tasks (2020)", url: "https://arxiv.org/abs/2005.11401", why: "the paper that named RAG" }
  - { title: "Introducing Contextual Retrieval (Anthropic, 2024)", url: "https://www.anthropic.com/news/contextual-retrieval", why: "a practical fix for chunks that lose their context" }
  - { title: "Vector search for RAG: pgvector vs MongoDB Atlas vs a vector database", url: "/blog/2026/11/vector-search-pgvector-vs-mongodb-atlas-vs-vector-database/", why: "where the index lives and what it costs" }
  - { title: "Next lesson: Prompt, retrieve or fine-tune? LoRA and when to train", url: "/learn/ai/fine-tuning-and-lora/" }
---
## The problem: the model has never read your handbook

Ask an assistant "How many days of parental leave do I get at my company?" It cannot know. The policy was not in its training data, it may have changed last month, and the answer differs by country. You could paste the whole handbook into the prompt, but handbooks are long, and most of it is irrelevant to this question.

**Retrieval-augmented generation** (RAG, Lewis et al., 2020) does the obvious thing: find the few passages that matter, put them in the prompt, and ask the model to answer from them. It is the standard way to give a model knowledge it was not trained on.

## Why RAG

- **Knowledge.** Your private or specialist documents.
- **Freshness.** Update a file, and the next answer changes. No retraining.
- **Citations.** You know which passage the answer came from, so users can check it.
- **Permissions.** Filter what is retrievable by who is asking.

## The pipeline

| Stage | What happens | Typical choices |
|---|---|---|
| 1. Chunk | Split documents into passages | By heading, then ~100 to 300 words with overlap |
| 2. Embed | Turn each chunk into a vector | A sentence-embedding model |
| 3. Index | Store vectors for fast nearest-neighbour search | HNSW graph (hierarchical navigable small world) or a flat scan for small data |
| 4. Retrieve | Embed the question, fetch the closest chunks | Top 20 to 50 candidates |
| 5. Rerank | Reorder candidates with a stronger model | Cross-encoder reranker, keep top 3 to 8 |
| 6. Generate | Prompt with the chunks, ask for cited answers | "Answer only from the sources; say if you can't" |

Stages 1 to 5 decide the quality ceiling. Stage 6 can only use what it is given.

## Chunking

Chunks that are too big bury the answer in noise and waste tokens. Too small, and a sentence loses what it refers to ("it expires after 30 days": what does?). Practical rules:

- Split on structure first (headings, paragraphs), and only then on size.
- Add overlap, so a sentence cut at a boundary appears whole in one chunk.
- Prepend the document title and heading to every chunk.

Arithmetic for a 1,000-word document with chunks of 200 words and 40 words of overlap: each new chunk advances by 200 - 40 = 160 words, so chunks start at words 0, 160, 320, 480, 640 and 800. That is 6 chunks. Overlap costs you about 20 per cent more stored text here (6 × 200 = 1,200 words stored for 1,000 words of source).

## Vector search and its blind spot

A vector index finds chunks whose meaning is close to the question. The index itself is usually **HNSW**, a layered graph that lets you hop towards nearer neighbours quickly instead of comparing against every vector. It is approximate: it trades a little recall for a lot of speed.

Dense retrieval is good at paraphrase ("time off for a new baby" finds "parental leave"). It is weaker at exact strings: product codes, error numbers, names, rare jargon. **Keyword search** with BM25 (a TF-IDF-style scoring function) has the opposite profile. So use both.

## Hybrid search and reciprocal rank fusion

You now have two ranked lists whose scores are on different scales, so you cannot just add them. **Reciprocal rank fusion** (RRF) ignores scores and uses only ranks: each document earns `1 / (k + rank)` from each list it appears in, and the earned amounts are summed. The constant `k` (commonly 60) stops the very top ranks from dominating.

```python
def rrf(rankings, k=60):
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0) + 1 / (k + rank)
    return sorted(scores.items(), key=lambda kv: kv[1], reverse=True)

keyword = ["doc1", "doc2", "doc3"]
dense = ["doc2", "doc4", "doc1"]
for doc, s in rrf([keyword, dense]):
    print(doc, round(s, 5))
```

Output:

```text
doc2 0.03252
doc1 0.03227
doc4 0.01613
doc3 0.01587
```

By hand: doc2 is 2nd in the keyword list and 1st in the dense list, so 1/62 + 1/61 = 0.01613 + 0.01639 = 0.03252. doc1 is 1st and 3rd: 1/61 + 1/63 = 0.03227. doc4 appears only in the dense list at rank 2: 1/62 = 0.01613. doc3 appears only in the keyword list at rank 3: 1/63 = 0.01587. Documents that both lists like rise to the top, and no tuning is needed.

<details markdown="1">
<summary>Predict first, then reveal: doc3 was the keyword search's 3rd choice and doc4 the dense search's 2nd. Why does doc4 win?</summary>

RRF only looks at rank, and a rank of 2 earns more than a rank of 3 (1/62 versus 1/63). Neither document is in both lists, so the one ranked higher in its own list wins. The gaps are tiny because with k = 60 the curve is flat. That flatness is deliberate: it makes the fusion favour agreement between lists over the top spot of any single one.

</details>

## Reranking

The first stage embeds the question and chunks separately, which is fast but coarse. A **reranker** (usually a cross-encoder) takes the question and one candidate together and outputs a relevance score. It is too slow to run over a million chunks but fine over 30 candidates. A typical shape is: retrieve 30 by hybrid search, rerank, keep the best 5.

## Contextual retrieval

A chunk like "Revenue grew 3% over the previous quarter" is useless alone: which company, which quarter? Anthropic's contextual retrieval (2024) has a model write a short situating sentence for each chunk before it is embedded and indexed for keywords. Anthropic reported that this cut failed retrievals by about 49 per cent, and by about 67 per cent when combined with reranking, on its own test sets. Your numbers will differ, so measure.

## Generating with citations

Number the retrieved chunks in the prompt, instruct the model to cite them like [1], and to say so when the sources do not contain the answer. Then show the user the sources. This does not eliminate hallucination, but it makes it checkable.

## Where RAG fits

- **Long context versus RAG.** Large context windows let you paste more, but retrieval still wins on cost, latency, permissions and attention, since a focused prompt is easier for a model to use than a vast one. They are complementary.
- **GraphRAG.** Building a knowledge graph over documents helps questions about relationships across many documents. It is a niche tool with real build cost.
- **Agentic retrieval.** Instead of a fixed pipeline, give an agent search tools (even plain `grep` and file reading) and let it search iteratively. Coding agents often work this way, and it suits changing, structured corpora.

## The bridge

RAG supplies facts at question time. But sometimes the problem is not missing facts but the wrong behaviour: the wrong tone, an unreliable output format, a narrow skill. That calls for changing the model itself. The next lesson gives you a ladder for choosing between prompting, retrieval and fine-tuning, and explains LoRA, the cheap way to fine-tune.
