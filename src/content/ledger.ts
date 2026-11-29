export const LEDGER_READOUT = {
  figure: "About 2,800",
  unit: "tokens",
  label: "Always-on context added by a default Claude Code install with the standards.",
  qualifier: "Estimated from character counts, not a tokenizer. Measured 2026-11-30: 2,182 for the 13 pinned skills alone, 2,795 for the default install (28 skills archived), 4,377 with every skill kept active. Source: the Skills page, install cost chapter.",
  source: "README, what an install costs; measured 2026-11-30",
} as const;

export const LEDGER_MEASURE = {
  text: "To see your own numbers, turn on the feature-usage mod, and read Claude Code's own transcripts with the usage-mine script: they hold the real token counts per turn.",
  source: "README, mods table",
} as const;
