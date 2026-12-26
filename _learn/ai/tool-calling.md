---
last_modified_at: 2026-12-24
title: "Tool calling and structured output"
description: "How a language model uses tools: it asks, your code runs the function, and the result goes back. Includes JSON Schema definitions and good tool design."
track: ai
level: 7
order: 39
minutes: 9
outcome: "By the end you can write a tool definition, trace the full tool-calling loop by hand, and explain why the model never runs code itself."
prereq: "Lesson 35 on prompting and context engineering."
terms:
  - { t: "Tool call", d: "A structured request from the model, naming a function and giving its arguments. It is text, not an action." }
  - { t: "JSON Schema", d: "A standard way to describe the shape of a JSON object: field names, types and which are required. Tool definitions use it." }
  - { t: "Structured output", d: "Model output that is constrained to match a schema, so your code can parse it without guessing." }
  - { t: "Parallel tool calls", d: "Several independent tool calls returned in one model turn, which your code can run at the same time." }
  - { t: "Tool result", d: "The text your code sends back after running the function, so the model can continue." }
mistake: "Thinking the model executes the function. It only writes a request. Your code decides whether to run it, with which limits, and what to send back."
try_it:
  - "Write a tool definition for a function `get_order_status(order_id)` with a name, a one-sentence description and a JSON Schema for its one argument."
  - "Write by hand the three messages of a full round trip: the user question, the model's tool call, and your tool result."
  - "Make the tool fail on purpose (unknown order) and write an error message that tells the model what to try next."
  - "Rewrite a tool with five parameters into two tools with two parameters each. Which is easier to describe?"
  - "Ask any chat model to answer only with JSON matching a schema you write. Try to break it with an odd question. Note what happens."
  - "Check what your code would do if the model asked for a tool that does not exist."
quiz:
  - q: "In the tool-calling loop, who actually runs the function?"
    options:
      - "The model, inside its forward pass"
      - "Your application code, after it reads the model's request"
      - "The model provider's servers, always"
      - "The JSON Schema validator"
    answer: 1
    why: "The model only emits text that names a function and its arguments. Your code chooses whether and how to run it. The tempting answer, the model itself, is wrong because a network that predicts tokens has no way to execute anything."
  - q: "A tool returns the single word 'error'. What is the main problem?"
    options:
      - "Tools must never return errors"
      - "The model cannot read the word 'error'"
      - "Errors make the context window larger"
      - "The model gets no clue about what to change, so it will probably repeat the same call"
    answer: 3
    why: "A useful error says what was wrong and what to try. Models can read errors fine; the failure is that a bare 'error' gives them nothing to act on."
  - q: "Which tool design is usually easiest for a model to use correctly?"
    options:
      - "One tool called `do_action` with a free-text `mode` argument"
      - "A single tool with twenty optional parameters"
      - "Tools named tool1, tool2 and tool3"
      - "Several tools with clear names, short descriptions and few parameters each"
    answer: 3
    why: "The model picks tools by reading names and descriptions, so clear and narrow wins. One do-everything tool pushes the confusion into its arguments."
  - q: "Why is structured output useful even when the model is usually good at writing JSON?"
    options:
      - "It makes the model more intelligent"
      - "Your code can rely on the shape instead of handling occasional malformed text"
      - "It removes the need for a schema"
      - "It guarantees the answer is factually correct"
    answer: 1
    why: "Constraining output to a schema protects the parser, not the facts. A value can match the schema and still be wrong, which is why you still validate and check."
go_deeper:
  - { title: "Building effective agents (Anthropic)", url: "https://www.anthropic.com/engineering/building-effective-agents", why: "the appendix on writing tools for models is short and practical" }
  - { title: "Hugging Face agents course", url: "https://huggingface.co/learn/agents-course", why: "free, hands-on tool use and agents" }
  - { title: "Next lesson: Workflows and agents: the patterns that work", url: "/learn/ai/workflows-and-agents/" }
---
## A model that can only talk

Imagine a very well-read colleague locked in a room with a letterbox. They cannot check the weather, query your database or add two large numbers reliably. But they can write you a note: "Please look up order 4417 and tell me the result." You do it, slide the answer back, and they carry on.

That is tool calling. A language model produces text, nothing else. Tool calling is a convention for making some of that text a structured request, so your code can act on it and feed the result back.

## The loop

Every provider's API differs in detail, but the shape is the same:

1. You send the conversation plus a list of tool definitions.
2. The model replies either with a normal answer, or with one or more **tool calls**: a function name and arguments.
3. Your code runs the function. The model does not.
4. You append the result to the conversation and call the model again.
5. Repeat until the model replies with a normal answer.

In provider-neutral pseudo-code:

```python
messages = [user_question]
while True:
    reply = model(messages, tools=tool_definitions)
    messages.append(reply)
    if not reply.tool_calls:
        return reply.text
    for call in reply.tool_calls:
        result = run(call.name, call.arguments)   # your code, your rules
        messages.append(tool_result(call.id, result))
```

Note that the whole conversation, including earlier tool results, is sent again every turn. The model has no memory between calls (lesson 42 comes back to this).

## A tool definition

A tool is described to the model with a name, a description and a JSON Schema for the arguments. Here is the shape used by Anthropic's Messages API at the time of writing (December 2026). Other providers use slightly different wrapper fields, but the same three ideas.

```json
{
  "name": "get_order_status",
  "description": "Look up the status of one order by its numeric ID. Returns status and delivery date.",
  "input_schema": {
    "type": "object",
    "properties": {
      "order_id": { "type": "integer", "description": "The order number, e.g. 4417" }
    },
    "required": ["order_id"]
  }
}
```

The model never sees your Python. It sees this text and decides, from the description, whether and how to call it. When it wants the tool, its reply contains something like this:

```json
{ "type": "tool_use", "id": "call_1", "name": "get_order_status", "input": { "order_id": 4417 } }
```

You run `get_order_status(4417)`, then send back a result tied to that `id`, for example `"shipped, arriving 12 December"`. The model then writes the final answer for the user.

## A worked round trip

Count what travels on each call. Say the user asks "Where is order 4417?" and the numbers below are illustrative.

| Call | You send | Model returns |
|---|---|---|
| 1 | question + tool definition (about 150 tokens) | a tool call (about 30 tokens) |
| 2 | question + definition + the model's call + your result (about 220 tokens) | the final answer (about 25 tokens) |

Two model calls for one user question. Tool use multiplies calls, and each call re-sends the history, so cost and latency grow with the number of steps. Keep this arithmetic in mind: it returns in the next lessons.

<details markdown="1">
<summary>Predict first, then reveal: the user asks for the weather in Pune and in Leeds. How many model calls?</summary>

Two is the most you should need. Many models can return both calls in one turn (**parallel tool calls**) because the two lookups do not depend on each other. Your code runs both, ideally at the same time, sends back two results, and the model writes one answer. That is two model calls, not three. If the second lookup depended on the first, the model would have to wait and the count would rise. Whether a model uses parallel calls well varies, so test yours.
</details>

## Structured output

Tool calling is one case of a wider need: getting output your code can parse. Two common techniques:

- **Schema-constrained output.** Many APIs let you pass a JSON Schema and constrain decoding, so the model can only produce tokens that keep the output valid. This is the "constrained decoding" previewed in lesson 28.
- **A tool as a schema.** Define a tool such as `record_invoice(vendor, total, currency)` and tell the model to call it. The arguments are your structured output; you never need to execute anything.

Constraining the shape does not guarantee correctness. `{"total": 1200}` is valid even if the invoice says 1,020. Validate values with ordinary code, such as range checks, and keep a human in the loop where mistakes are costly.

## Good tool design

The model chooses tools the way a new colleague would, by reading names and descriptions. So:

- **Name by intent.** `search_orders` beats `query`.
- **Describe when to use it,** and what it returns, in one or two sentences.
- **Few parameters,** with simple types. Prefer an enum to free text where the options are fixed.
- **Return less.** Trim results to what the model needs. A 20,000-token database dump wastes context and hides the answer.
- **Make errors helpful.** `"No order 9999. Order IDs are 4 digits; try search_orders by customer name."` lets the model recover. A bare `"error"` does not.
- **Be safe by default.** The model's arguments are untrusted input. Validate them, limit them, and require confirmation for anything that sends, pays or deletes.

## What comes next

One loop with one tool is the building block. The next lesson asks the design question: when should you hard-code the sequence of steps, and when should you let the model decide?
