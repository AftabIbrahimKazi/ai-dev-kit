---
name: opus-5-6
description: Claude Opus 5.6 (claude-opus-5-6) protocol. Trigger when working with, routing to, or writing code that calls Opus 5.6.
---

# Opus 5.6 — Flagship Protocol

Model ID: `claude-opus-5-6` · 1M context · 128K max output · $4 in / $20 out per MTok (cache reads $0.20). The current Opus and the default flagship: long-running agentic coding, code review and knowledge work. Same price as Opus 5.5.

## Staleness guard
Model facts here (ID, pricing, limits, API rules) were verified 2026-12-10. If a newer Claude generation exists or the API contradicts this file: verify against current docs (Models API / platform.claude.com or the claude-api skill), follow the live source, and log the correction in `learnings.md`.

## Learnings
Apply `learnings.md` if the `learnings-inject` mod supplied it (never search). At end, add one dated bullet only for a new, non-obvious lesson (what worked, what wasted tokens, what you'd prompt differently); merge, don't duplicate.

## Hard API rules
- **30-day data retention is required.** Under zero data retention it 400s unless Anthropic has cleared the org; say so before switching, or stay on Opus 5.5.
- **Thinking is always on.** `disabled`, `between_tools` and `budget_tokens` 400. Omit `thinking`; control depth with `effort`.
- **Forced `tool_choice` (`any` / `tool`), prefill and `temperature`/`top_p`/`top_k` are rejected.** Use `auto` + `strict: true` + a prompt naming the tool, or structured outputs.
- **New: `stop_reason: "schema_enforcement_failed"`** (HTTP 200; a 400 on Bedrock) with `strict` tools or `output_config.format`. Check `stop_reason` before parsing JSON or running a tool. Schema keywords outside JSON Schema, such as `nullable`, 400.
- **History-editing check applies to every account.** Editing `system`, `tools` or an earlier message before a thinking block 400s. Keep histories append-only and pin MCP tool lists.
- **Thinking blocks stay with the model and account.** It reads Sonnet 5.6 and Fable 5.2 blocks; only Opus 5.6 reads its own.
- **Computer use** needs `computer_toolset_20260801` everywhere, Bedrock included.
- Don't assume fast mode. No `output-300k` batch beta.
- Refusals are HTTP 200 + `stop_reason: "refusal"`. Ship `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`.
- Summarized thinking arrives only when each block ends: show a progress indicator.

## Effort — default is `medium`, set it explicitly
Start `medium` and test neighbours; a level does not mean what it did on Opus 5.5. For agentic coding set `max_tokens` to 128,000 and stream. Allow 16,000 or more on any request that can compact.

## Prompting patterns (add a line only where the behaviour shows)
- **Research reads more than needed:** ask for narrow searches and only the lines needed (not for coding).
- **Writes concisely**, sometimes too tersely: say to keep every point and let the body run as long as needed.
- **Follows style rules literally:** review blanket rules such as "sacrifice grammar for concision" in `CLAUDE.md` and memory files.
- **Starts tools before stating a plan:** ask for a sentence or two of plan first and short updates at each major step.
- **Over-cautious in agent work:** treat other agents' warnings as things to check; ask first only where a step could cause serious unknown harm.
- **Long commands:** split slow suites into independent parts and run them together; use the 1-hour cache past 5 minutes.

## Token discipline
- Cache-first layout; a miss is relatively expensive. Verify `cache_read_input_tokens`.
- Fan cheap sweeps down to Haiku 5.5 or Sonnet 5.6; keep Opus 5.6 as orchestrator.
