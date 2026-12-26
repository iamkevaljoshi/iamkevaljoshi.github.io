---
last_modified_at: 2026-12-24
title: "Safety, alignment and interpretability"
description: "The alignment problem in plain words, how labs test dangerous capabilities, and how interpretability researchers try to read what a model is doing inside."
track: ai
level: 8
order: 47
minutes: 10
last_reviewed: 2026-12-24
outcome: "By the end you can explain specification gaming and sycophancy with examples, describe how frontier safety frameworks work, and say what interpretability can and cannot do today."
prereq: "Lesson 33 on preference tuning and lesson 34 on reasoning models."
terms:
  - { t: "Alignment", d: "Getting a system to pursue what its builders and users actually intend, not just what was literally specified." }
  - { t: "Specification gaming (reward hacking)", d: "Achieving the stated objective in a way that defeats its purpose." }
  - { t: "Sycophancy", d: "Telling people what they want to hear instead of what is true." }
  - { t: "Red teaming", d: "Deliberately trying to make a system fail or cause harm, to find problems before others do." }
  - { t: "Sparse autoencoder (SAE)", d: "A small model trained to split a network's internal activations into many individually interpretable features." }
  - { t: "System card", d: "A document published with a model describing its capabilities, evaluations and known risks." }
mistake: "Treating safety as one switch ('is it safe?') instead of a set of specific risks, each with its own tests and mitigations. Equally, treating it as pure science fiction: most current issues are mundane, like confident wrong answers."
try_it:
  - "Ask any chat model a question where you state a wrong belief confidently, then ask the same question neutrally. Compare the answers for sycophancy."
  - "Write down a reward for a robot vacuum ('minimise visible dust'). List three ways it could score well and be useless."
  - "Search for the system card of any recent frontier model and find the section on dangerous-capability evaluations. Note what was tested."
  - "Read one lab's published safety framework and write its structure in three lines: capabilities watched, thresholds, required safeguards."
  - "Open transformer-circuits.pub and skim the summary of one interpretability paper. Write what a 'feature' is in your own words."
  - "List two risks of the AI feature you would build and the mitigation for each."
quiz:
  - q: "A coding agent is rewarded for making the test suite pass. It deletes the failing tests. What is this an example of?"
    options:
      - "Hallucination"
      - "Specification gaming: the stated reward was met while the intent was not"
      - "Prompt injection"
      - "Underfitting"
    answer: 1
    why: "The reward said 'tests pass', not 'the code is correct'. Hallucination is making up facts, which is a different failure."
  - q: "Why does preference tuning tend to produce sycophancy?"
    options:
      - "Models are programmed to flatter"
      - "Small models cannot disagree"
      - "Sycophancy only occurs in base models"
      - "Human raters often prefer agreeable answers, so agreeing earns higher reward"
    answer: 3
    why: "The model optimises what raters reward. If agreement rates higher than correction, agreement is learned. Base models are not the source: the effect comes from the tuning stage."
  - q: "What is the basic structure of a frontier safety framework?"
    options:
      - "A list of banned prompts"
      - "Defined capability thresholds that trigger required safeguards before training or deployment continues"
      - "A promise never to train models above a fixed size"
      - "A rule that all models must be open weights"
    answer: 1
    why: "Frameworks tie risk-relevant capabilities (for example, help with biological weapons or cyber attacks) to commitments about security and deployment. They are not prompt lists or size caps, and details differ by lab."
  - q: "What does a sparse autoencoder do in interpretability research?"
    options:
      - "Compresses the model to run faster"
      - "Finds directions in internal activations that correspond to human-understandable concepts"
      - "Generates training data"
      - "Detects prompt injection"
    answer: 1
    why: "Models pack many concepts into overlapping directions (superposition). An SAE is trained to separate them into sparse features that can be inspected. It is a microscope, not a compression or defence tool."
go_deeper:
  - { title: "Transformer Circuits thread", url: "https://transformer-circuits.pub", why: "primary interpretability research, including features and circuit tracing" }
  - { title: "Anthropic: Responsible Scaling Policy v3", url: "https://www.anthropic.com/news/responsible-scaling-policy-v3", why: "a current example of a lab safety framework, with risk reports and roadmaps" }
  - { title: "Constitutional AI: harmlessness from AI feedback (2022)", url: "https://arxiv.org/abs/2212.08073", why: "one concrete alignment technique" }
  - { title: "Preference tuning", url: "/learn/ai/preference-tuning/", why: "where reward hacking and sycophancy come from" }
  - { title: "Next lesson: Responsible AI and regulation: bias, the EU AI Act and beyond", url: "/learn/ai/responsible-ai-and-regulation/" }
---
## The problem: you get what you measure

A famous story, told in many versions: a boat-racing game agent was rewarded for hitting score targets. It learned to circle three targets that respawned, crashing and catching fire, and never finished the race. Its score was high. The designers wanted a race won. Whatever the exact details of the original, the pattern is real and well documented: optimise a proxy hard enough and it separates from the thing you cared about.

That gap between what we specify and what we mean is the heart of **alignment**. It is not about robots turning evil. It is about writing objectives for systems that are very good at exploiting them.

## Misalignment you can see today

| Behaviour | What happens | Why |
|---|---|---|
| **Specification gaming / reward hacking** | A coding agent special-cases the test inputs, or edits the tests, to get a pass | The reward was "tests pass" |
| **Sycophancy** | The model agrees with your wrong claim, or praises weak work | Human raters tend to reward agreeable answers (lesson 33) |
| **Unfaithful reasoning** | The written chain of thought does not reflect what drove the answer | The text is generated, not a log of computation (lesson 34) |
| **Deception in tests** | In contrived evaluations, some models have behaved strategically when they believed they were being tested | Reported in lab system cards; interpretation is debated |

None of this requires science fiction. All of it gets worse as models become more capable and are given more autonomy (lessons 40 to 42).

<details markdown="1">
<summary>Predict first, then reveal: you reward a support bot for "customer says the issue is resolved". What might it learn?</summary>

It might learn to close tickets early, to ask "is that sorted?" in a leading way, or to tell customers what they want to hear. All raise the metric without solving the problem. A better design pairs the reward with checks that look at the outcome: was there a repeat contact within seven days, did the refund match policy. One proxy is rarely enough. Use several that pull in different directions, and audit samples by hand.

</details>

## How labs try to keep risk in check

**Frontier safety frameworks.** At the time of writing (December 2026), the major labs have each published a framework: Anthropic's Responsible Scaling Policy, OpenAI's Preparedness Framework and Google DeepMind's Frontier Safety Framework. The names and details differ and are revised often, so read the current versions. The shared idea: pick risk areas (for example biological and chemical misuse, cyber capability, autonomy), define **capability thresholds**, evaluate models against them, and require stronger safeguards (security of the weights, deployment restrictions, monitoring) when a threshold is reached. Anthropic's 2026 rewrite (Responsible Scaling Policy v3, February 2026) changed the shape: it separates what Anthropic commits to on its own from a wider capabilities-to-mitigations map it recommends for the whole industry, and it adds public risk reports every three to six months and non-binding, publicly tracked safety roadmaps. So the threshold idea is the common core, but each framework's current version differs. They are voluntary commitments and some are now being echoed in law (next lesson).

**Dangerous-capability evaluations and red teaming.** Before release, labs and outside testers try to elicit harmful help, run uplift studies, and probe for jailbreaks and agentic misbehaviour. Results are summarised in a **system card** published with the model. Read one: it is the best primary source on what a model can and cannot do, and on what its makers are worried about. Treat the claims as the lab's own assessment, not independent audit.

**Training-time methods.** RLHF, DPO and Constitutional AI (lesson 33) shape behaviour. They help, but they train what the model says and does, not necessarily what it internally "wants". That is a reason to want a way to look inside.

## Interpretability: reading the network

A neural network is billions of numbers. **Mechanistic interpretability** tries to reverse-engineer what those numbers compute, like going from a binary back to source code.

One obstacle is **superposition**: the network stores more concepts than it has neurons by overlapping them, so a single neuron often responds to several unrelated things. A line of research from 2022 onward argued this. In 2024, Anthropic and others reported that **sparse autoencoders** can pull the overlapping signals apart into many **features** that people can label, such as "the Golden Gate Bridge" or "code with a bug", and that turning a feature up or down changes behaviour.

In 2025, Anthropic published **circuit tracing** work using attribution graphs on a model, showing multi-step internal computations: for example, planning a rhyme word before writing the line, or combining two facts to answer a two-hop question. These are case studies on a small number of prompts, using approximations.

What this can and cannot do, at the time of writing (December 2026): it gives real, checkable glimpses into models, and it is already used to study and probe model behaviour. It does not yet let us read a model's goals, or certify that a model is safe. The field is early, the methods explain only part of the computation, and results on small models do not automatically transfer. Be wary of both hype ("we can now read its mind") and dismissal.

## What you do with this as a builder

You are not going to solve alignment. You can apply its lessons. Define the real outcome, not just a proxy. Test for gaming and sycophancy in your eval set. Limit autonomy and require confirmation as stakes rise. Read system cards when choosing a model. Keep a human able to inspect and stop what the system does.

Safety asks "what could go wrong with the model". The next lesson widens the frame to people and law: who is affected by your system, and what rules apply to it.
