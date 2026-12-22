#!/usr/bin/env node
import * as fs from 'node:fs';

const AUTO_LINES = 150;
const AUTO_CHARS = 8000;

export function outputOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const v = value as Record<string, unknown>;
  return ['output', 'stdout', 'stderr'].map((k) => (typeof v[k] === 'string' ? (v[k] as string) : '')).filter(Boolean).join('\n');
}

export function reply(tool: string, input: any): object {
  const antigravity = tool === 'antigravity';
  if (antigravity && input?.toolCall?.name !== 'run_command') return {};
  if (!antigravity && !/^bash$/i.test(String(input?.tool_name ?? ''))) return {};
  const command = String((antigravity ? input.toolCall.args?.CommandLine : input.tool_input?.command) ?? '');
  const text = outputOf(antigravity ? input.result : input.tool_response);
  if (/log-db[\\/]/.test(command) || (text.length <= AUTO_CHARS && text.split('\n').length <= AUTO_LINES)) return {};
  if (input.cwd) { try { process.chdir(input.cwd); } catch { return {}; } }
  const digest = require('./cli.js').capture(command, text) as string;
  if (antigravity) return { overwriteResult: digest };
  if (tool === 'codex') return { decision: 'block', reason: digest, systemMessage: digest.split('\n')[0] };
  return { output: digest };
}

if (require.main === module) {
  try {
    console.log(JSON.stringify(reply(process.argv[2] ?? '', JSON.parse(fs.readFileSync(0, 'utf8')))));
  } catch {
    console.log('{}');
  }
}
