---
name: fable-5-2
description: Claude Fable 5.2 (claude-fable-5-2) protocol. Trigger when working with, routing to, or writing code that calls Fable 5.2 (or Mythos 5.2).
---

# Fable 5.2 — Maximum-Capability Protocol

Model ID: `claude-fable-5-2` · 1M context (default and max) · 128K max output · $8 in / $40 out per MTok (cache reads $0.20) · knowledge cutoff June 2026. Cheaper than Fable 5.1. `claude-mythos-5-2` (verified organisations only) has the same capabilities, price and API surface.

## Staleness guard
Model facts here (ID, pricing, limits, API rules) were verified 2026-12-10. If a newer Claude generation exists or the API contradicts this file: verify against current docs (Models API / platform.claude.com or the claude-api skill), follow the live source, and log the correction in `learnings.md`.

## Self-improvement (do this first and last)
1. **At start:** read `learnings.md` in this skill's folder if it exists. Apply every relevant lesson.
2. **At end:** append one dated bullet only for a new, non-obvious lesson (what worked, what wasted tokens, what you'd prompt differently). Most uses add nothing. Merge instead of duplicating; delete disproven bullets.

## When to route work here
Only the top of the difficulty range: long-horizon autonomous runs, hard architecture or debugging that other models failed, first-shot builds of well-specified systems. Routine work belongs on Opus 5.6.

## Hard API rules (each is a 400 if violated)
- **Omit `thinking`** (or `{type: "adaptive"}`). `disabled` and `budget_tokens` are rejected. No sampling params, no prefill, no forced `tool_choice`.
- **History-editing check applies to every account.** Keep histories append-only and pin MCP tool lists.
- **Earlier models can't read its thinking blocks** (Opus 5.6 can), and blocks work only in the producing account.
- **Computer use** needs `computer_toolset_20260801` except on Amazon Bedrock.
- **Advisor** must be Fable 5.2 or Mythos 5.2.
- Handle `stop_reason: "refusal"` before reading content; ship `fallbacks: "default"` with beta `server-side-fallback-2026-07-01`.
- Requires 30-day data retention. No Priority Tier. Fast mode is available ($16 / $80).

## Effort — default is `high`
`low` for quick, well-specified work and fast subagents; `medium` for interactive coding and chat; `high` for hard agentic work and unattended runs. `xhigh`/`max` only with a measured gain. Effort barely changes reply length: set length in the prompt. At `high` and above set a large `max_tokens` and stream.

## Getting the most out of it
- **Full spec up front**, with the reason. Goals and constraints, not steps.
- **Remove "think less" lines** at `medium` and above; lower effort instead.
- **Stops early on long tasks** (more at `low`/`medium`): say to keep working until done, working through ordinary obstacles but leaving deliberate blocks alone.
- **Name what is approved**, and the exact actions that need approval.
- **Say who owns the code** if you want it to improve structure; expect more tokens and unrequested changes.
- **Silent long turns:** request `display: "updates"`.
- **Extra subagents:** review delegation lines before adding new ones.
- **Caution piles up** across memory and instruction files: prune stale notes.
- **Final reports:** ask it to write for a reader who has not seen the work, key points first.
