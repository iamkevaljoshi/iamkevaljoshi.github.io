---
last_modified_at: 2026-12-24
title: "What AI is: AI, machine learning, deep learning and generative AI"
seo_title: "What AI is: AI, ML, deep learning and generative AI"
description: "How AI, machine learning, deep learning and generative AI nest together, when learned rules beat hand-written ones, and what today's models can and cannot do."
track: ai
level: 1
order: 1
minutes: 8
last_reviewed: 2026-12-24
outcome: "By the end you can explain the difference between AI, machine learning, deep learning and generative AI, and say when a learned system beats hand-written rules."
prereq: "None. If you can read a little Python, you can follow every lesson."
terms:
  - { t: "Artificial intelligence (AI)", d: "Any software that does a task we would normally say needs intelligence. The label is broad and has meant different things in different decades." }
  - { t: "Machine learning (ML)", d: "Building software by showing it examples so it works out the rules itself, instead of you writing the rules." }
  - { t: "Deep learning", d: "Machine learning that uses neural networks with many layers. It is what made images, speech and text work well." }
  - { t: "Generative AI", d: "Models that produce new content, such as text, images or code, rather than only labelling their input." }
  - { t: "Large language model (LLM)", d: "A very large neural network trained to predict the next piece of text. Chat assistants are built on top of one." }
mistake: "Treating 'AI' and 'ChatGPT-style chatbot' as the same thing. Most AI in production is a small model doing one job, such as ranking, fraud scoring or translation."
try_it:
  - "Pick a decision you make at work, such as whether an email is urgent. Write down the rules you would need to code it by hand."
  - "Find three cases where your rules would fail. Those cases are where learning from examples helps."
  - "Name one product you use that contains machine learning but is not a chatbot."
  - "Open the How AI answers tool, type a short prompt, and look at how the answer is built one piece at a time."
  - "Ask a chat assistant to count the letters in a long word and to multiply two six-digit numbers. Try it in a fast mode and in a reasoning mode, or with a small local model, and compare. Note which settings get it wrong, and keep that in mind for later lessons."
quiz:
  - q: "Which statement best describes how machine learning differs from traditional programming?"
    options:
      - "You supply the data and the answers, and the computer works out the rules"
      - "You supply the rules and the data, and the computer works out the answers"
      - "You supply only the rules, and the computer collects the data itself"
      - "You supply nothing, and the computer decides what to do"
    answer: 0
    why: "In machine learning the rules are the output of training. The second option describes ordinary programming. The tempting last option confuses learning with magic: the model still needs your data."
  - q: "How do the four terms nest?"
    options:
      - "Generative AI contains machine learning, which contains deep learning, which contains AI"
      - "Deep learning contains AI, which contains machine learning"
      - "AI contains machine learning, which contains deep learning, which contains most generative AI"
      - "They are four unrelated fields"
    answer: 2
    why: "AI is the widest circle. Machine learning is one way to build AI, deep learning is one kind of machine learning, and today's generative models are deep networks. Reversing the order is the common slip."
  - q: "A tax rule changes every year and is written in law as exact thresholds. Is a learned model the best tool?"
    options:
      - "Yes, because learned models are always more accurate"
      - "Yes, because you can retrain it on last year's returns"
      - "No, because machine learning cannot handle numbers"
      - "No, because explicit rules are exact, auditable and cheap here"
    answer: 3
    why: "When the rules are known and precise, write them. Learning is for problems where the rules are too many or too fuzzy to write down. Learned models are not always more accurate."
  - q: "Which is a fair description of today's AI systems?"
    options:
      - "Narrow in design, though broad language models can attempt a very wide range of tasks and still fail unpredictably"
      - "General intelligence that matches a human at everything"
      - "Only able to repeat sentences from their training data"
      - "Perfectly reliable when the prompt is long enough"
    answer: 0
    why: "Language models are surprisingly broad, but they make confident mistakes. The 'only repeats' claim is also wrong: they combine patterns to produce new text."
go_deeper:
  - { title: "How AI answers", url: "/tools/how-ai-answers/", why: "see a language model build an answer one token at a time" }
  - { title: "Google Machine Learning Crash Course", url: "https://developers.google.com/machine-learning/crash-course", why: "a free, short companion to this level" }
  - { title: "Next lesson: How machines learn", url: "/learn/ai/how-machines-learn/" }
---
## The problem: a spam filter you write by hand

Suppose you must stop spam. You start writing rules. If the subject contains "FREE MONEY", block it. If the sender is not in the address book and the message has more than three links, block it. It works on day one.

By day ten the spammers write "FR3E M0NEY". By day thirty they send plain, polite messages with one link. Your rule list grows to hundreds of lines, each one a patch for yesterday's trick, and genuine mail from your bank starts to vanish.

Now flip the approach. Collect 100,000 emails, each marked "spam" or "not spam" by real people. Give them to a program that adjusts itself until its guesses match the marks. You never write a rule about "FREE MONEY". The program finds that, and thousands of subtler patterns, on its own. That flip is the whole idea of **machine learning**:

| Approach | You provide | The computer produces |
|---|---|---|
| Traditional programming | Rules + data | Answers |
| Machine learning | Data + answers | Rules (a model) |

The rules it learns are not readable `if` statements. They are a large pile of numbers, and the next few lessons explain what those numbers are.

## The circles: AI, ML, deep learning, generative AI

These four terms are nested, like Russian dolls.

- **Artificial intelligence (AI)** is the widest circle. The term was coined in the 1955 proposal for a 1956 summer workshop at Dartmouth. It covers anything from a 1970s chess program built on hand-written search rules to a modern chatbot.
- **Machine learning (ML)** is the part of AI where the system learns its behaviour from data.
- **Deep learning** is the part of ML that uses neural networks with many layers. You will build one from scratch in Level 3.
- **Generative AI** is the family of models that create new content. Most generative AI today is deep learning, though older methods such as n-gram text generators also count. **Large language models (LLMs)** are the text-generating members of this group, and they are the subject of Levels 5 to 7.

Not everything inside AI is learned. A route planner or a rule-based tax calculator is AI in the broad sense but contains no learning. And not all ML is deep: a lot of business prediction still uses simpler models that you will meet in Level 2.

## What changed, and when

Machine learning is decades old. Three moments explain why it suddenly feels different.

1. **2012.** A deep network called AlexNet won the ImageNet image-recognition contest by a wide margin. It used GPUs (graphics chips) to train a network on over a million labelled photos. Deep learning went from curiosity to default for vision, then speech.
2. **2017.** Google researchers published "Attention Is All You Need", which introduced the transformer. It is the design behind almost every modern language model, and Level 5 takes it apart piece by piece.
3. **2022.** ChatGPT, released in November, put a chat interface on a large language model that had been trained to follow instructions. Millions of non-programmers tried it in weeks.

The ingredients were the same each time: more data, more computing power, and an architecture that makes use of both.

## Narrow and general

Most AI is **narrow**: it does one task well, such as reading X-rays or recommending a video. **General** AI, a system that can do any intellectual task a person can, is a research goal, not a product. People disagree about how close language models are to it. For this course the useful answer is practical: language models are broad, because text can describe almost any task, but their reliability varies from task to task.

At the time of writing (December 2026), a good frontier model can write and explain code, summarise long documents, translate, draft, and reason through multi-step problems. It can also state falsehoods fluently, invent citations, and follow an instruction injected into a document it was only meant to read. Fast, non-reasoning modes and small local models also still miscount letters and slip on exact arithmetic without a calculator tool, while reasoning modes usually get these right. You will learn the mechanical reasons for each of these, which is better than memorising a list.

<details markdown="1">
<summary>Predict first, then reveal: should a bank use machine learning to calculate the interest on a savings account?</summary>

No. The interest rule is exact and the bank is legally accountable for every penny. A few lines of ordinary code do this perfectly, cheaply and auditably. Machine learning earns its place when the rule is impossible to write down, such as "does this transaction look like fraud?" A good engineer reaches for learning only when rules fail, and checks first whether a simple rule is good enough.

</details>

## A quick test for any AI claim

When you meet a product described as "AI-powered", ask three plain questions. What is the input, and what is the output? Where did the examples come from that shaped it? What happens when it is wrong, and who notices? A photo app that tags faces, a bank that scores card transactions and a chatbot that drafts emails all answer these differently, and the answers tell you more about their risks than the label does. Keep these questions handy, because the rest of the course gives you the vocabulary to answer them precisely.

## Where this course goes

Level 1 gives you the vocabulary and a first working model. Level 2 covers the classic machine learning that still solves most business problems. Levels 3 to 5 open up neural networks and transformers. Levels 6 to 8 cover assistants, agents, evaluation, security and responsibility. Every lesson has a small worked example, a prediction box, a four-question quiz and a link to the next step.

First, though, we need to be precise about how a machine learns. The next lesson separates the four main ways: supervised, unsupervised, self-supervised and reinforcement learning, and shows which one sits behind each product you use.
