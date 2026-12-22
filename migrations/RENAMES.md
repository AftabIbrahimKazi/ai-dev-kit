# Skill Rename Ledger

**Purpose:** informs existing project installs about library renames/merges so they can update carefully without disturbing their working flow. Read by the install-kit's migration step (Step 3b) on every re-install. **Not a skill, not temporary — never delete this file or its rows**; the rows are the only record old installs can be matched against.

When a library skill is renamed or merged, add a row here (newest first).

| Date | Old name | New name | Notes |
|---|---|---|---|
| 2026-12-22 | `fable-5-1` | `fable-5-2` | New model generation |
| 2026-12-22 | `opus-5-5` | `opus-5-6` | New model generation |
| 2026-12-22 | `sonnet-5-5` | `sonnet-5-6` | New model generation |
| 2026-11-01 | `big-pickle` | `opencode-all-models` | Merged: now `opencode-all-models/models/big-pickle.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `glm-5-2` | `opencode-all-models` | Merged: now `opencode-all-models/models/glm-5-2.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `deepseek-v4` | `opencode-all-models` | Merged: now `opencode-all-models/models/deepseek-v4.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `kimi-k2-6` | `opencode-all-models` | Merged: now `opencode-all-models/models/kimi-k2-6.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `qwen3-coder` | `opencode-all-models` | Merged: now `opencode-all-models/models/qwen3-coder.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `minimax-m3` | `opencode-all-models` | Merged: now `opencode-all-models/models/minimax-m3.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `devstral-2` | `opencode-all-models` | Merged: now `opencode-all-models/models/devstral-2.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `mimo-v2-5` | `opencode-all-models` | Merged: now `opencode-all-models/models/mimo-v2-5.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `gpt-oss` | `opencode-all-models` | Merged: now `opencode-all-models/models/gpt-oss.md`, read on demand (cuts the skill list) |
| 2026-11-01 | `local-small-models` | `opencode-all-models` | Merged: now `opencode-all-models/models/local-small-models.md`, read on demand (cuts the skill list) |
| 2026-07-15 | `all-models` | `claude-all-models` | Standardized collective files to `<brand>-all-models` |
| 2026-07-15 | `opencode-open-models` | `opencode-all-models` | Same convention; renamed shortly after creation |
