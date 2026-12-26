---
last_modified_at: 2026-12-24
title: "Responsible AI and regulation: bias, the EU AI Act and beyond"
seo_title: "Responsible AI: bias, the EU AI Act and beyond"
description: "Where bias in AI systems comes from, why fairness metrics conflict, and a plain overview of the EU AI Act, US rules and India's guidelines. Not legal advice."
track: ai
level: 8
order: 48
minutes: 9
last_reviewed: 2026-12-24
outcome: "By the end you can trace three sources of bias, show with numbers why two fairness definitions can conflict, and place an AI system in the EU AI Act's risk tiers."
prereq: "Lesson 11 on metrics and lesson 3 on data, labels and leakage."
terms:
  - { t: "Proxy variable", d: "A feature that is not itself sensitive but correlates with something that is, such as postcode standing in for ethnicity." }
  - { t: "Demographic parity", d: "A fairness definition requiring the same selection rate for each group." }
  - { t: "Equal opportunity", d: "A fairness definition requiring the same true positive rate for each group: qualified people are accepted equally often." }
  - { t: "Human oversight", d: "Design that lets a person understand, override or stop an automated decision." }
  - { t: "Risk tier", d: "A category in the EU AI Act (unacceptable, high, limited, minimal) that sets which obligations apply." }
mistake: "Removing the sensitive column (gender, caste, religion) and declaring the model fair. Proxies and historical labels carry the same signal back in."
try_it:
  - "Choose a decision an AI could make about people, such as shortlisting job applicants or approving loans."
  - "List the data sources for training it and, for each, one way that history might encode unfairness."
  - "Name two features that could be proxies for a protected attribute."
  - "Using the numbers in this lesson, compute selection rate and true positive rate for two groups of your own invention."
  - "Place your system in an EU AI Act tier and note which obligations that implies. Then check the Official Journal text or a lawyer."
  - "Write one paragraph of a human-oversight design: who can override, with what information, how fast."
quiz:
  - q: "A hiring model is trained on ten years of past hiring decisions. What is the most likely bias source?"
    options:
      - "The model architecture"
      - "The learning rate"
      - "Too little compute"
      - "The labels: past decisions reflect past human preferences and prejudices"
    answer: 3
    why: "When the label is 'who we hired before', the model learns to imitate history, bias included. Architecture and learning rate do not introduce that pattern."
  - q: "Group A has 50% qualified applicants and group B has 20%. A perfect classifier accepts exactly the qualified. Which statement is true?"
    options:
      - "It satisfies equal opportunity but not demographic parity"
      - "It satisfies demographic parity but not equal opportunity"
      - "It satisfies both"
      - "It satisfies neither"
    answer: 0
    why: "Every qualified person is accepted in both groups, so true positive rates are equal (100%). But selection rates are 50% and 20%, so parity fails. When base rates differ, you generally cannot have both: you must choose, and justify the choice."
  - q: "Which is the best description of the EU AI Act's approach?"
    options:
      - "Obligations that scale with risk, with some practices prohibited and heavy duties on high-risk uses"
      - "One set of identical rules for every AI system"
      - "A ban on all generative AI"
      - "Voluntary guidelines with no penalties"
    answer: 0
    why: "The Act is risk-based: a few uses are banned, high-risk uses (such as hiring or credit decisions) carry strict requirements, limited-risk systems mainly need transparency, and most others are largely unregulated. It is binding law with fines."
  - q: "Your company reads that EU high-risk obligations were postponed. What is the sensible action?"
    options:
      - "Stop thinking about governance until the new date"
      - "Keep building documentation and oversight now, and confirm exact dates in the Official Journal or with counsel"
      - "Treat the dates as final from a blog post"
      - "Assume the Act no longer applies to you"
    answer: 1
    why: "Dates have moved and may move again, and the prohibitions and general-purpose model duties already apply. The groundwork (risk assessment, logging, oversight) takes time and is good practice anyway. Always verify dates at the primary source."
go_deeper:
  - { title: "EU AI Act explorer and full text", url: "https://artificialintelligenceact.eu", why: "article-by-article reading, with the caveat to check the Official Journal for current dates" }
  - { title: "OWASP Top 10 for LLM applications", url: "https://genai.owasp.org/llm-top-10/", why: "the technical-risk companion to this governance view" }
  - { title: "Next lesson: Capstone: design, evaluate and ship an AI feature", url: "/learn/ai/capstone-ship-an-ai-feature/" }
---
## The problem: the model that learned the past

A company trains a model to shortlist job applicants, using ten years of its own hiring decisions. The model never sees gender. It does see "captain of the netball team", a gap in employment and a postcode. Months later someone notices that the shortlist is far less diverse than the applicant pool. Nobody wrote a rule to discriminate. The system learned the pattern that was already there.

Responsible AI is the practice of finding that kind of problem before it harms someone, and of designing for accountability. Regulation is the part where the law starts asking you to prove you did.

**This lesson is a general introduction and not legal advice.** Laws change and depend on your facts and jurisdiction. Ask a qualified lawyer before relying on any of it.

## Where bias comes from

1. **Data.** Some people are under-represented. Face and speech systems have been shown to work worse for groups poorly covered in training data.
2. **Labels.** If the label is a human decision (hired, approved, arrested), the model copies human bias. If the label is a proxy for the real goal (arrests for crime), it copies the proxy's distortions.
3. **Proxies.** Deleting a sensitive column does not help if other features stand in for it. This is the same pattern as leakage in lesson 3.
4. **Feedback loops.** A system that shows people what it predicts they will like, or sends police where it predicts crime, changes the data it learns from next time.
5. **Use.** A model validated for one population gets used on another.

Language models add a further source: they absorb the biases of web text, and post-training only partly corrects them.

## Fairness metrics disagree

There is no single definition of fair. Two common ones:

- **Demographic parity**: each group is selected at the same rate.
- **Equal opportunity**: among people who truly qualify, each group is accepted at the same rate (equal true positive rate).

**Worked example.** Group A has 100 applicants and 50 are qualified. Group B has 100 applicants and 20 are qualified. A perfect classifier accepts exactly the qualified people.

| | Qualified | Accepted | Selection rate | True positive rate |
|---|---|---|---|---|
| Group A | 50 | 50 | 50% | 100% |
| Group B | 20 | 20 | 20% | 100% |

Equal opportunity holds. Demographic parity fails (50% against 20%). To force parity at, say, 35% each, you would have to accept 35 people from Group B, but only 20 are qualified, so at least 15 unqualified people are accepted, while from Group A you would reject 15 of the 50 qualified, dropping their true positive rate to 70%. You have to give something up. Results by Kleinberg and colleagues and by Chouldechova (both 2016) show that, when base rates differ, several natural fairness criteria cannot all hold at once for an imperfect classifier. The choice is therefore a human and often legal judgement, not a calculation. Which one is right depends on the harm: wrongly rejecting a qualified person, or wrongly accepting a risky one.

<details markdown="1">
<summary>Predict first, then reveal: you forbid the model from using gender. Does the shortlist become gender-neutral?</summary>

Probably not. If the training labels reflect biased past decisions, and other features correlate with gender (sport, job titles, career gaps, even writing style), the model can recover the pattern. The honest approach is to measure outcomes by group, which needs the sensitive attribute for evaluation even if the model never uses it, and to test for disparities directly. Where the law restricts holding the attribute, use approved methods and take advice.

</details>

## Transparency and human oversight

Two practices appear in nearly every framework. **Transparency**: tell people when they are dealing with AI, document what the system is for, how it was evaluated and where it fails (a model card, lesson 12), and be able to explain decisions that affect someone. **Human oversight**: a person with the authority, information and time to override. Oversight fails when the human is a rubber stamp, so measure how often people actually change the AI's decision, and watch for automation bias (trusting the machine too much).

## The EU AI Act in one page

The EU AI Act is binding law in the European Union, with fines, and it can apply to non-EU companies whose systems are used in the EU. It is risk-based.

| Tier | Meaning | Examples |
|---|---|---|
| Unacceptable | Prohibited | Social scoring (by public or private actors), manipulative techniques that cause harm, certain biometric uses |
| High-risk | Strict duties: risk management, data governance, documentation, logging, human oversight, accuracy and robustness | AI in hiring, credit, education, essential services, safety components of regulated products |
| Limited | Transparency duties | Chatbots must disclose they are AI, labelling of synthetic content |
| Minimal | Largely unregulated | Spam filters, most game AI |

General-purpose AI models (the foundation models behind chat assistants) have their own obligations, with extra duties for those posing systemic risk.

**Timeline, at the time of writing (December 2026):** the Act entered into force in August 2024, prohibitions applied from February 2025, and general-purpose model obligations from August 2025. The original date for most high-risk duties was August 2026. The Digital Omnibus on AI, [Regulation (EU) 2026/1744](http://data.europa.eu/eli/reg/2026/1744/oj), was published in the Official Journal on 24 July 2026 and entered into force on 27 July 2026. It moves the high-risk duties to 2 December 2027 for stand-alone high-risk uses (Annex III) and 2 August 2028 for those built into regulated products (Annex I). It did not postpone the transparency duties in Article 50, which apply from 2 August 2026. Providers of generative systems already on the market before that date have until 2 December 2026 to add machine-readable marking of synthetic content. The Omnibus also adds two new prohibitions, on AI systems that generate intimate or sexually explicit images of identifiable people without their consent, which apply from 2 December 2026. Dates can still change, so check the Official Journal and the European Commission's AI Act pages for what is in force when you read this.

## Beyond the EU

- **United States.** No single federal AI law. At the time of writing (December 2026) a patchwork of state laws applies, for example California's SB 53 on frontier-model transparency and Colorado, whose 2024 AI Act was replaced in May 2026 by [SB 26-189](https://leg.colorado.gov/bills/sb26-189), a narrower law on automated decision-making technology in consequential decisions, with main duties such as developer documentation starting on 1 January 2027. A December 2025 federal executive order sought to challenge or discourage some state rules. The picture is moving, so verify it.
- **India.** In November 2025 the Ministry of Electronics and Information Technology (MeitY) published India AI Governance Guidelines. They are principle-based and sector-agnostic, built around seven principles (often called "sutras"), favour innovation, and lean on existing laws and sector regulators rather than a new AI statute. India's Digital Personal Data Protection Act 2023 also applies to personal data used in AI. Its Rules were notified in November 2025, with most duties phased in over 18 months, so check the current commencement dates. The guidelines are non-binding, and a later edition may supersede the 2025 text.
- **Elsewhere.** Many countries have their own approaches, from binding rules to voluntary standards.

Whatever the jurisdiction, the habits are the same: know your system's purpose, assess who could be harmed, test across groups, keep records, keep a human in the loop, and be honest about limits. That list is the backbone of the capstone, where you will put every level of this course into one shipped feature.
