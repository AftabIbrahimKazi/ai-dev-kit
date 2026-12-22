---
name: sonnet-5-6
description: Claude Sonnet 5.6 (claude-sonnet-5-6) protocol. Trigger when working with, routing to, or writing code that calls Sonnet 5.6.
---

# Sonnet 5.6 — Speed-Value Protocol

Model ID: `claude-sonnet-5-6` · 1M context · 128K max output · $2 in / $10 out per MTok (cache reads $0.10). The current Sonnet, at the same price as Sonnet 5.5. For the hardest long-horizon work, route up to Opus 5.6.

## Staleness guard
Model facts here (ID, pricing, limits, API rules) were verified 2026-12-10. If a newer Claude generation exists or the API contradicts this file: verify against current docs (Models API / platform.claude.com or the claude-api skill), follow the live source, and log the correction in `learnings.md`.

## Learnings
Apply `learnings.md` if the `learnings-inject` mod supplied it (never search). At end, add one dated bullet only for a new, non-obvious lesson (what worked, what wasted tokens, what you'd prompt differently); merge, don't duplicate.

## Hard API rules
- **Thinking can't be turned off.** `disabled`, `between_tools` and `budget_tokens` 400. Omit `thinking`, lower `effort`, and select content blocks by `type`.
- **Forced `tool_choice` (`any` / `tool`), prefill and `temperature`/`top_p`/`top_k` are rejected.** Use `auto` + `strict: true` + a prompt naming the tool, or structured outputs.
- **New: `stop_reason: "schema_enforcement_failed"`** (HTTP 200; a 400 on Bedrock) with `strict` tools or `output_config.format`. Check `stop_reason` before parsing JSON or running a tool.
- **History-editing check applies to every account.** Keep histories append-only and pin MCP tool lists.
- **Thinking blocks stay with the model and account.** It can't read Opus 5.6 blocks.
- **Computer use** needs `computer_toolset_20260801` everywhere, Bedrock included.
- **Advisor tool** rejects earlier Sonnets, Haiku and Opus 4.x as advisors.
- Refusals are HTTP 200 + `stop_reason: "refusal"`, now including `cryptanalysis`. Fallback targets: `claude-sonnet-5-5`, `claude-sonnet-5`.

## Effort — default is now `medium`, set it explicitly
Sonnet 5.5 defaulted to `high`. Start `medium`. Lower levels use fewer tokens and check their work less. Try other levels before `max`. At `high` and above, thinking can use up `max_tokens` and cut off the answer.

## Prompting patterns (add a line only where the behaviour shows)
- **Stops to ask too often:** say to finish the task, pick the sensible option, state it, and ask only before risky or irreversible steps. **Unrequested changes:** ask for the smallest change that does the job.
- **Final reports drop details:** ask for every change, failure, assumption and anything not tested, stated only from tool results.
- **Many tool calls before speaking:** ask for a short plan first and updates at each major step.
- **Long web research:** can search until context overflows at `max`; lower effort or limit searches per step.
- **Long agent tasks:** turn on compaction, and tell the summary to keep file paths verbatim and hide secrets.
- **Follows formatting rules very closely:** a "no markup" rule can also stop citations.

## Token discipline
- Judge cost per completed task, not per token.
- Keep the prefix stable so the cache is used.
