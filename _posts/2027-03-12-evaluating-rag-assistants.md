---
layout: post
title: "Evaluating a RAG assistant: golden sets, permissions and regression tests"
seo_title: "RAG Evaluation: Golden Sets and Regression Tests"
description: "Build a practical RAG evaluation that checks retrieval, grounded answers, freshness and access controls before release."
ai_summary: "A RAG evaluation combines versioned golden questions and evidence with retrieval, groundedness, relevance, freshness, permission and abstention tests. Automated judges need human calibration, and aggregate scores must not conceal unauthorized retrieval or critical failures."
date: 2027-03-12 10:00:00 +0530
last_reviewed: 2026-12-24
category: ai
image: /assets/img/og/evaluating-rag-assistants.png
tags: [RAG, AI, Evaluation, Search, Security]
---

A convincing answer is not necessarily a correct answer. It can be supported by an obsolete page, omit the key condition or quote a document the reader should never have seen. A useful evaluation separates those failures instead of reducing the system to one score.

The [vector search comparison]({{ '/blog/2026/11/vector-search-pgvector-vs-mongodb-atlas-vs-vector-database/' | relative_url }}) discusses storage and retrieval choices. This article asks whether the complete assistant earns trust after deployment.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>
{::options toc_levels="2" /}

## TL;DR

- Build a versioned golden set of realistic questions, expected evidence and user permissions.
- Test retrieval, groundedness, answer relevance and freshness separately.
- Check that unauthorized documents never reach the model, citations or logs.
- Include unanswerable and adversarial questions; a justified refusal can be the correct outcome.
- Use automated scoring for breadth and human review for calibration and consequential failures.

![An evaluation pipeline checks retrieval and authorization before scoring the answer and release decision.]({{ '/assets/img/blog/evaluating-rag-assistants/01-evaluation-pipeline.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## Build a golden set

Start with questions from real user needs, after removing sensitive information and obtaining appropriate permissions. Add common tasks, ambiguous wording, multi-document questions, changed content, no-answer cases and distinct access roles. Split examples by scenario and risk, not just by random sampling. Reserve a separate holdout set so tuning does not simply memorize the test.

For each case record the question, test identity, corpus version, expected authorized evidence IDs, reference facts, expected refusal if applicable and reviewer notes. Keep evidence and assertions updated when content or policy changes. Use synthetic identities and non-sensitive fixtures for permission tests; protect any real test data and logs.

## Measure the stages separately

| Check | Question | Example signal |
|---|---|---|
| Retrieval | Did relevant authorized evidence reach the model? | Hit rate (success) at k per question, or recall at k per document, against labelled evidence |
| Ranking | Is useful evidence near the top? | Precision at k, mean reciprocal rank (MRR) or nDCG on labelled chunks |
| Groundedness | Are answer claims supported by retrieved context? | Supported claims divided by assessed claims |
| Relevance and completeness | Does the answer actually address the question? | Human rubric against reference facts |
| Freshness | Is the cited version current and not withdrawn? | Version and publication-state assertions |
| Authorization | Did any restricted content cross the boundary? | Zero unauthorized retrieved chunks, citations and outputs |
| Abstention | Does the assistant decline when evidence is insufficient? | Correct refusals on no-answer cases |

For an illustrative set of 40 answerable questions, suppose at least one labelled relevant document appears in the top five for 34. The **hit rate at 5** (also called success at 5) is **34 / 40 = 85%**. That is not document-level recall, which asks what share of all the relevant documents were retrieved, and it says nothing about answer correctness. Also inspect the six misses, slices and critical failures.

[Ragas' faithfulness definition](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) compares answer claims to retrieved context. Ragas also documents context precision, context recall and response relevancy. Its documentation says the legacy metrics API will be deprecated in version 0.4 and removed in 1.0 (as read in December 2026), so check the current API before you build on it. A faithful answer can still repeat stale or incorrect source material, so check the source separately. [Microsoft's RAG evaluator guidance](https://learn.microsoft.com/en-us/azure/foundry/concepts/evaluation-evaluators/rag-evaluators) likewise distinguishes retrieval, groundedness and relevance. Automated judges can disagree or miss subtle errors. Known LLM-judge biases include a preference for the answer in a particular position, for longer answers (verbosity) and for answers written by the same model family (self-preference). Randomise the order of compared answers, use a different model family as judge where you can, and sample and adjudicate against human labels before relying on thresholds.

## Test permissions and freshness end to end

Create two identities with intentionally different access to a test document. Test direct and paraphrased questions, cross-tenant cases and revoked access. Inspect the retrieved chunks and citations, not only the final answer. Enforce access on the server at retrieval time and validate cache keys and invalidation; prompts are not authorization. The [safe database-agent guide]({{ '/blog/2026/11/letting-ai-agents-query-your-database-safely/' | relative_url }}) explains related least-privilege boundaries.

Publish a changed fixture, observe the index update and verify that the answer and citation move to the new version within the agreed freshness window. Repeat for unpublish and permission revocation. Test delayed indexing explicitly instead of assuming updates are instantaneous.

## Turn the set into a release gate

Freeze the corpus, index configuration, model, prompts, evaluator versions and test cases for a comparable baseline. Run the same suite after a model, chunking, index or permission change. Compare critical scenarios and slices as well as overall metrics. A sample policy might block any unauthorized retrieval, require review of every unsupported high-impact claim and allow only an agreed small regression in retrieval quality. These are governance choices, not universal thresholds.

Record failing evidence and assign an owner. Re-run failed cases and a stable holdout after a fix; periodically review production samples with privacy safeguards. Monitor latency, cost and failures alongside quality so a better answer does not hide an unusable service.

{% assign ai_cost_post = site.posts | where: 'url', '/blog/2027/03/real-cost-of-ai-features/' | first %}
{% if ai_cost_post %}For token and caching trade-offs, see [the real cost of AI features]({{ ai_cost_post.url | relative_url }}).{% endif %}

## Common mistakes

- **Scoring only fluent answers:** the wrong document may have been retrieved.
- **Trusting a judge without calibration:** automated scores are estimates, not ground truth.
- **Treating a citation as proof:** inspect its version and whether it supports the claim.
- **Testing only an administrator:** role, tenant and revocation tests are essential.
- **Using an aggregate as a security gate:** one leak can matter more than a high average.

Need help establishing an evaluation baseline? [Get in touch]({{ '/contact/' | relative_url }}).

### References

- [RAG evaluators](https://learn.microsoft.com/en-us/azure/foundry/concepts/evaluation-evaluators/rag-evaluators) (Microsoft Learn)
- [Faithfulness](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/faithfulness/) and [available metrics](https://docs.ragas.io/en/stable/concepts/metrics/available_metrics/) (Ragas)
