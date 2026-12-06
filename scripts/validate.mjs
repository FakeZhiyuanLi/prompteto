#!/usr/bin/env node
// Validates data/people.json and data/prompts.json. No dependencies.
// Usage: node scripts/validate.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => JSON.parse(readFileSync(join(root, f), 'utf8'));

const STAGES = new Set(['interview', 'plan', 'build', 'test', 'debug', 'review', 'context', 'rules', 'ship', 'write']);
const KINDS = new Set(['prompt', 'skill', 'rules', 'command', 'workflow', 'collection', 'tool-spec']);
const MAX_QUOTE_WORDS = 12;

const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const isURL = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

const people = read('data/people.json');
const prompts = read('data/prompts.json');

const personIds = new Set();
for (const p of people) {
  const at = `people/${p.id ?? '?'}`;
  for (const k of ['id', 'name', 'handle', 'bio']) if (!p[k] || typeof p[k] !== 'string') err(at, `missing "${k}"`);
  if (personIds.has(p.id)) err(at, 'duplicate id');
  personIds.add(p.id);
  if (!/^[a-z0-9-]+$/.test(p.id || '')) err(at, 'id must be lowercase kebab-case');
  for (const [k, u] of Object.entries(p.links || {})) if (!isURL(u)) err(at, `link "${k}" must be an https URL`);
  if (p.avatar && !isURL(p.avatar)) err(at, 'avatar must be an https URL');
}

const promptIds = new Set();
const used = new Set();
for (const p of prompts) {
  const at = `prompts/${p.id ?? '?'}`;
  for (const k of ['id', 'title', 'author', 'kind', 'summary']) if (!p[k] || typeof p[k] !== 'string') err(at, `missing "${k}"`);
  if (!/^[a-z0-9-]+$/.test(p.id || '')) err(at, 'id must be lowercase kebab-case');
  if (promptIds.has(p.id)) err(at, 'duplicate id');
  promptIds.add(p.id);
  if (!personIds.has(p.author)) err(at, `unknown author "${p.author}" (add them to data/people.json)`);
  used.add(p.author);
  if (!KINDS.has(p.kind)) err(at, `kind must be one of ${[...KINDS].join(', ')}`);
  if (!Array.isArray(p.stages) || !p.stages.length) err(at, 'needs at least one stage');
  else for (const s of p.stages) if (!STAGES.has(s)) err(at, `unknown stage "${s}"`);
  if (!Array.isArray(p.points) || p.points.length < 2) err(at, 'needs at least two "points"');
  if (!Array.isArray(p.techniques) || !p.techniques.length) err(at, 'needs at least one technique');
  if (!Array.isArray(p.tools) || !p.tools.length) err(at, 'needs at least one tool');
  if (!p.source || !isURL(p.source.url) || !p.source.label) err(at, 'source needs an https "url" and a "label"');
  if (p.date != null && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(p.date)) err(at, 'date must be YYYY, YYYY-MM or YYYY-MM-DD');
  if (p.quote != null) {
    if (typeof p.quote !== 'string') err(at, 'quote must be a string or null');
    else if (words(p.quote) > MAX_QUOTE_WORDS) err(at, `quote is ${words(p.quote)} words; keep verbatim quotes to ${MAX_QUOTE_WORDS} or fewer`);
  }
  if (p.starter != null && typeof p.starter !== 'string') err(at, 'starter must be a string or null');
  if (p.derived && (!p.derived.by || !p.derived.note)) err(at, 'derived needs "by" and "note"');
  if (p.summary && p.summary.length > 320) err(at, 'summary is long; keep it under 320 characters');
}

for (const id of personIds) if (!used.has(id)) err(`people/${id}`, 'has no prompts');

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`✓ ${prompts.length} prompts from ${people.length} engineers look good.`);
