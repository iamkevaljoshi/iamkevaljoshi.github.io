---
last_modified_at: 2026-12-24
title: "Project: build a tool-using agent and a small MCP server"
seo_title: "Project: a tool-using agent and a small MCP server"
description: "Write an agent loop in Python with a calculator and a file-search tool, run it on a local model with Ollama, then expose the search tool as an MCP server."
track: ai
level: 7
order: 43
minutes: 25
last_reviewed: 2026-12-24
kind: project
outcome: "By the end you have a working agent loop with two tools, a step limit and logging, plus a small MCP server that exposes the file-search tool to any MCP client."
prereq: "Lessons 39 to 42 of this level, Python 3.11+, and a laptop that can run a small local model."
terms:
  - { t: "Agent loop", d: "The cycle of calling the model, running any tools it requests, and feeding the results back until it gives a final answer." }
  - { t: "Max-steps guard", d: "A hard limit on loop iterations so a confused agent stops instead of running forever." }
  - { t: "Ollama", d: "A free program that runs open-weight models on your own machine and offers a local API, including tool calling." }
  - { t: "MCP server", d: "A program that exposes tools through the Model Context Protocol so any MCP client can use them." }
  - { t: "stdio transport", d: "An MCP connection where the client starts the server as a child process and talks to it over standard input and output." }
mistake: "Evaluating arithmetic with Python's eval() because it is a one-liner. The model's arguments are untrusted input, so eval would run whatever it sends."
try_it:
  - "Install Ollama from ollama.com, then run `ollama pull qwen3:4b` (or any small model whose page lists tool support). Then `pip install ollama`."
  - "Create a folder `notes/` with two or three small .txt or .md files that contain facts you can ask about."
  - "Save the agent code below as `agent.py` and run `python agent.py`. Read the step log."
  - "Run the stubbed test, which needs no model, to prove the loop and the guard work."
  - "Ask a question that needs both tools, then one that needs neither. Compare the logs."
  - "Break it on purpose: ask the calculator for `__import__('os')`. Check that the error comes back as text and the agent recovers or stops at the step limit."
  - "Install the MCP SDK with `pip install mcp`, save `notes_server.py`, and test it with the `check_server.py` client below or any MCP client."
quiz:
  - q: "Why does the loop stop after a fixed number of steps even when the model has not given a final answer?"
    options:
      - "Models are not allowed to run longer"
      - "A confused model could call tools forever, spending time and money"
      - "Tools only work for six calls"
      - "The context window resets every six steps"
    answer: 1
    why: "Nothing in the model guarantees it will stop. The guard is your code's safety net. The other options invent limits that do not exist."
  - q: "The calculator parses the expression with Python's ast module and allows only numbers and arithmetic operators. Why not simply call eval()?"
    options:
      - "eval is slower"
      - "The model's text is untrusted, and eval would execute any code it contained"
      - "eval cannot do multiplication"
      - "ast is always more accurate"
    answer: 1
    why: "Arguments come from a model that may be steered by hostile text in a file or web page. eval turns that text into code execution. Speed and accuracy are not the issue."
  - q: "When a tool fails, the agent code returns an error string as the tool result instead of raising an exception. Why?"
    options:
      - "Exceptions cannot be caught in Python"
      - "Tool results must always start with the word error"
      - "It hides the failure from the log"
      - "The model can read the message and adjust its next call"
    answer: 3
    why: "A crash ends the run. A helpful message lets the model fix its arguments or try another approach. It is also logged, so nothing is hidden."
  - q: "What do you gain by exposing search_files through an MCP server rather than only as a function inside agent.py?"
    options:
      - "The model becomes more accurate at searching"
      - "The tool no longer needs a description"
      - "Any MCP-capable application can use the tool without custom glue code"
      - "Security checks become unnecessary"
    answer: 2
    why: "MCP is about reuse across applications. It does not change model accuracy, descriptions still matter, and you still validate inputs and limit what the server can read."
go_deeper:
  - { title: "Model Context Protocol: documentation", url: "https://modelcontextprotocol.io", why: "current SDK quickstarts and the specification, which may differ from this lesson" }
  - { title: "Hugging Face agents course", url: "https://huggingface.co/learn/agents-course", why: "more agents to build, free" }
  - { title: "Letting AI agents query your database safely", url: "/blog/2026/11/letting-ai-agents-query-your-database-safely/", why: "what to add before an agent touches real data" }
  - { title: "Next lesson: Evaluating AI: benchmarks, eval sets and LLM-as-judge", url: "/learn/ai/evaluating-ai-systems/" }
---
## What you will build

An agent is a loop around a model. In this project you write that loop yourself, in about 80 lines, so no framework hides what happens. It has two tools (a safe calculator and a search over a folder of notes), a limit on steps, and a log of every call. Then you turn the search tool into an MCP server.

Everything runs free on your own machine. The agent uses a small local model through **Ollama**, which exposes tool calling in its API. If you prefer a hosted API, only the `ollama_chat` function changes (see the end of the code section). A small local model is less reliable than a frontier model, so expect some odd behaviour. That is useful for learning, because it shows why the guard and the error messages matter.

## Setup

Install Ollama from ollama.com, then pull a small model that supports tools. The one named here was a reasonable choice at the time of writing (December 2026); if it is not available, pick any small model whose Ollama page lists the "tools" capability.

```bash
ollama pull qwen3:4b
pip install ollama
mkdir notes
echo "The project deadline is Friday 18 December." > notes/plan.txt
echo "The budget is 500 pounds per month." > notes/budget.md
```

## Part 1: the agent

Save as `agent.py`. The tools are plain Python functions. The loop follows lesson 39 exactly: call the model, run the requested tools, append results, repeat. The model call is passed in as an argument, which makes the loop easy to test without a model.

```python
import ast
import json
import operator
from pathlib import Path

MODEL = "qwen3:4b"   # any local model with tool support
NOTES_DIR = Path("notes")
MAX_STEPS = 6

# ---------- tools: plain Python functions ----------
OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
       ast.Div: operator.truediv, ast.Pow: operator.pow, ast.USub: operator.neg}

def _eval(node):
    if isinstance(node, ast.Constant) and type(node.value) in (int, float):
        return node.value
    if isinstance(node, ast.BinOp) and type(node.op) in OPS:
        left, right = _eval(node.left), _eval(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 100:
            raise ValueError("exponent too large (limit is 100)")   # stops 9**9**9 hanging the process
        return OPS[type(node.op)](left, right)
    if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
        return OPS[type(node.op)](_eval(node.operand))
    raise ValueError("only numbers and + - * / ** are allowed")

def calculator(expression: str) -> str:
    """Evaluate an arithmetic expression such as '(12 + 8) * 3'."""
    try:
        return str(_eval(ast.parse(expression, mode="eval").body))
    except Exception as e:
        return f"error: {e}. Send a plain arithmetic expression."

def search_files(query: str) -> str:
    """Find lines containing the query (case-insensitive) in the notes folder."""
    hits = []
    for path in sorted(NOTES_DIR.rglob("*")):
        if path.is_file() and path.suffix in {".txt", ".md"}:
            for n, line in enumerate(path.read_text().splitlines(), 1):
                if query.lower() in line.lower():
                    hits.append(f"{path.name}:{n}: {line.strip()}")
    return "\n".join(hits[:10]) or "no matches. Try a shorter or different keyword."

TOOLS = {"calculator": calculator, "search_files": search_files}
SCHEMAS = [
    {"type": "function", "function": {
        "name": "calculator", "description": calculator.__doc__,
        "parameters": {"type": "object",
                       "properties": {"expression": {"type": "string"}},
                       "required": ["expression"]}}},
    {"type": "function", "function": {
        "name": "search_files", "description": search_files.__doc__,
        "parameters": {"type": "object",
                       "properties": {"query": {"type": "string"}},
                       "required": ["query"]}}},
]

# ---------- the loop ----------
def ollama_chat(messages):
    import ollama
    return ollama.chat(model=MODEL, messages=messages, tools=SCHEMAS).message

def run_agent(question, chat=ollama_chat, max_steps=MAX_STEPS):
    messages = [
        {"role": "system", "content": "Answer using the tools when needed. Be brief."},
        {"role": "user", "content": question},
    ]
    for step in range(1, max_steps + 1):
        msg = chat(messages)
        messages.append(msg)
        if not msg.get("tool_calls"):
            return msg["content"]
        for call in msg["tool_calls"]:
            name, args = call["function"]["name"], call["function"]["arguments"]
            print(f"step {step}: {name}({json.dumps(args)})")
            func = TOOLS.get(name)
            try:
                result = func(**args) if func else f"error: unknown tool {name}"
            except TypeError as e:
                result = f"error: bad arguments ({e})"
            print(f"         -> {result[:80]!r}")
            messages.append({"role": "tool", "tool_name": name, "content": result})
    return "Stopped: step limit reached."

if __name__ == "__main__":
    print(run_agent("What is the monthly budget in the notes, times 12?"))
```

A few things to notice.

- **The calculator never uses `eval`.** It walks the parsed expression and allows only numbers and a few operators. Anything else becomes an error string.
- **Errors are returned as text,** with a hint about what to do next. The model sees them and can retry.
- **`max_steps`** ends the run if the model keeps calling tools. Six is generous for this task.
- **The log lines** show each call and the start of each result. When an agent misbehaves, this log is where you look first.
- **Ollama's Python library** returns message objects that behave like dictionaries (so `msg.get(...)` works) and accepts them back in the message list. The exact API may change, so check the current Ollama tool-calling docs if something fails.

To use a hosted API instead, replace `ollama_chat` with a function that calls that provider and returns a message in the same shape: `content` plus an optional list of `tool_calls`, each with a function name and an arguments dictionary. Each provider uses different field names, so you will convert between them. The loop does not change.

## Part 2: test the loop without a model

You can prove the loop and the guard work by feeding it a scripted fake model. This runs instantly and needs no Ollama. Save as `test_agent.py` in the same folder:

```python
import agent

script = iter([
    {"role": "assistant", "content": "", "tool_calls": [
        {"function": {"name": "search_files", "arguments": {"query": "budget"}}}]},
    {"role": "assistant", "content": "", "tool_calls": [
        {"function": {"name": "calculator", "arguments": {"expression": "500*12"}}}]},
    {"role": "assistant", "content": "The yearly budget is 6000 pounds."},
])
print(agent.run_agent("q", chat=lambda messages: next(script)))

# A model that never stops: the guard must end the run.
stuck = lambda messages: {"role": "assistant", "content": "", "tool_calls": [
    {"function": {"name": "calculator", "arguments": {"expression": "__import__('os')"}}}]}
print(agent.run_agent("q", chat=stuck, max_steps=2))
```

You should see two tool steps and then the final sentence, followed by two error lines and `Stopped: step limit reached.` The test also shows the calculator refusing hostile input.

## Part 3: expose search as an MCP server

Now the same `search_files` function becomes a tool any MCP client can use. The official MCP Python SDK has a small helper for this. At the time of writing (December 2026), `pip install mcp` installs version 2.4.1, and the SDK needs Python 3.11 or newer. Version 2 of the SDK renamed the helper class from `FastMCP` to `MCPServer`. The code below was run against that version. If you are on an older install (the 1.x line, for example `pip install "mcp<2"`), replace the import with `from mcp.server.fastmcp import FastMCP` and `MCPServer("notes")` with `FastMCP("notes")`. Nothing else changes. SDKs keep moving, so check the current docs at modelcontextprotocol.io if an import fails.

Save as `notes_server.py` next to `agent.py`:

```python
from mcp.server import MCPServer

from agent import search_files   # reuse the same function

mcp = MCPServer("notes")

@mcp.tool()
def search_notes(query: str) -> str:
    """Find lines containing the query in the notes folder."""
    return search_files(query)

if __name__ == "__main__":
    mcp.run()   # stdio transport by default
```

The decorator reads the function name, the type hints and the docstring and turns them into the same kind of tool definition you wrote by hand in lesson 39. Run it from the folder that contains `notes/`. Because it uses the stdio transport, you do not start it yourself. An MCP client starts it as a child process. To try it without a model, save this short client as `check_server.py` and run `python check_server.py`. It starts the server as a child process, lists the tools and calls one:

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def main():
    params = StdioServerParameters(command=sys.executable, args=["notes_server.py"])
    async with Client(params) as client:
        tools = await client.list_tools()
        print([t.name for t in tools.tools])
        result = await client.call_tool("search_notes", {"query": "budget"})
        print(result.content[0].text)


asyncio.run(main())
```

You should see `['search_notes']` and then `budget.md:1: The budget is 500 pounds per month.` You can also use the MCP Inspector (a developer tool from the MCP project) or add the server to any MCP-capable application by giving it the command `python` and the argument `notes_server.py`. Follow the current docs for the exact configuration format, which differs between clients.

Before pointing a real client at it, think about what the server can reach. This one reads only `.txt` and `.md` files under `notes/`. That limit is the point: an MCP server should expose the least it needs.

## What good looks like

- The stubbed test passes and the step guard fires.
- Your real run shows at least one tool call in the log, and the final answer matches the note.
- A bad calculator input produces an error string, not a crash.
- You can say, in one sentence each, what the loop, the schema and the guard are for.
- The MCP server lists `search_notes` in a client and returns lines from your notes.

Stretch ideas: nested powers such as `(9**100)**100` still build very large numbers, so limit the size of the result too (this is the "unbounded consumption" risk from lesson 46). Add a `read_file` tool with path checks so it cannot escape `notes/`, write the transcript to a JSON file, or add a human confirmation step before any tool that changes something.

## What comes next

You have built an agent and offered a tool to the wider ecosystem. Level 8 turns to the question every real system faces: how do you know it works? The next lesson covers benchmarks, your own eval sets and using a model as a judge.
