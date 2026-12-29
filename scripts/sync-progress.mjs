#!/usr/bin/env node
// Keeps PROGRESS.md, phase READMEs and docs/BUGS.md in sync with the feature files.
// Usage:
//   node scripts/sync-progress.mjs           regenerate generated sections
//   node scripts/sync-progress.mjs --check   verify consistency, exit 1 on problems (also regenerates nothing)
//   node scripts/sync-progress.mjs --next    print the next feature to build
//   node scripts/sync-progress.mjs --status  print a 5-line summary
//   node scripts/sync-progress.mjs --root <dir>   use another project root (for tests)
// No dependencies. Node 18+.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const rootIdx = args.indexOf('--root');
const ROOT = rootIdx >= 0 ? path.resolve(args[rootIdx + 1]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = args.includes('--check');
const NEXT = args.includes('--next');
const STATUS = args.includes('--status');
const PHASES_DIR = path.join(ROOT, 'docs', 'phases');
const PROGRESS = path.join(ROOT, 'PROGRESS.md');
const BUGS = path.join(ROOT, 'docs', 'BUGS.md');
const AI_EVAL = path.join(ROOT, 'docs', 'ai-eval.md');

const STATUSES = ['todo', 'in-progress', 'done'];
const problems = [];
const problem = (m) => problems.push(m);

// ---------- parsing ----------
function parseFrontmatter(text, file) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) { problem(`${file}: missing frontmatter`); return { fm: {}, body: text }; }
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      v = v.slice(1, -1).split(',').map((x) => x.trim()).filter(Boolean);
    } else {
      v = v.replace(/^"(.*)"$/, '$1');
    }
    fm[kv[1]] = v;
  }
  return { fm, body: text.slice(m[0].length) };
}

function acceptance(body) {
  const m = body.match(/## Acceptance criteria\r?\n([\s\S]*?)(?=\r?\n## |\s*$)/);
  const items = [];
  if (m) for (const line of m[1].split(/\r?\n/)) {
    const c = line.match(/^- \[( |x|X)\] (.*)$/);
    if (c) items.push({ done: c[1].toLowerCase() === 'x', text: c[2] });
  }
  return items;
}

const read = (p) => fs.readFileSync(p, 'utf8');
const write = (p, t) => fs.writeFileSync(p, t, 'utf8');

function loadAll() {
  const phases = [];
  if (!fs.existsSync(PHASES_DIR)) { problem('docs/phases not found'); return phases; }
  const dirs = fs.readdirSync(PHASES_DIR).filter((d) => /^phase-\d\d-/.test(d)).sort();
  for (const d of dirs) {
    const dir = path.join(PHASES_DIR, d);
    const readmePath = path.join(dir, 'README.md');
    if (!fs.existsSync(readmePath)) { problem(`${d}: README.md missing`); continue; }
    const rt = read(readmePath);
    const { fm } = parseFrontmatter(rt, `${d}/README.md`);
    const phase = { dir, d, readmePath, readmeText: rt, num: fm.phase, title: fm.title, milestone: fm.milestone, gate: fm.gate, features: [] };
    if (!['pending', 'passed'].includes(phase.gate)) problem(`${d}/README.md: gate must be pending or passed (got "${phase.gate}")`);
    const files = fs.readdirSync(dir).filter((x) => /^F\d\d-.*\.md$/.test(x)).sort();
    for (const fn of files) {
      const fp = path.join(dir, fn);
      const { fm: f, body } = parseFrontmatter(read(fp), `${d}/${fn}`);
      const acc = acceptance(body);
      phase.features.push({
        file: fp, rel: `docs/phases/${d}/${fn}`, id: f.id, title: f.title, phase: f.phase,
        status: f.status, depends: Array.isArray(f.depends) ? f.depends : [], evals: Array.isArray(f.evals) ? f.evals : [], acc,
      });
    }
    phases.push(phase);
  }
  return phases;
}

// ---------- checks ----------
function validate(phases, bugs) {
  const all = new Map();
  for (const p of phases) for (const f of p.features) {
    if (!f.id) { problem(`${f.rel}: missing id`); continue; }
    if (all.has(f.id)) problem(`${f.rel}: duplicate id ${f.id}`);
    all.set(f.id, f);
    const expectPrefix = `P${p.num}-F`;
    if (!f.id.startsWith(expectPrefix)) problem(`${f.rel}: id ${f.id} does not match phase ${p.num}`);
    if (!STATUSES.includes(f.status)) problem(`${f.rel}: invalid status "${f.status}"`);
    if (f.acc.length === 0) problem(`${f.rel}: no acceptance criteria`);
  }
  const evalIds = fs.existsSync(AI_EVAL) ? new Set([...read(AI_EVAL).matchAll(/\| (EV-\d\d) \|/g)].map((m) => m[1])) : new Set();
  for (const f of all.values()) {
    const done = f.acc.filter((a) => a.done).length;
    if (f.status === 'done' && done !== f.acc.length) problem(`${f.id}: status is done but ${f.acc.length - done} acceptance box(es) are not ticked`);
    if (f.status === 'todo' && done > 0) problem(`${f.id}: status is todo but ${done} acceptance box(es) are ticked (set in-progress)`);
    if (f.status !== 'todo' && f.acc.length && done === f.acc.length && f.status === 'in-progress') { /* allowed: ready to mark done */ }
    for (const dep of f.depends) {
      const target = all.get(dep);
      if (!target) { problem(`${f.id}: unknown dependency ${dep}`); continue; }
      if (dep === f.id) problem(`${f.id}: depends on itself`);
      if (f.status === 'done' && target.status !== 'done') problem(`${f.id}: done but dependency ${dep} is ${target.status}`);
    }
    for (const e of f.evals) if (evalIds.size && !evalIds.has(e)) problem(`${f.id}: unknown eval suite ${e}`);
  }
  // cycles
  const state = new Map();
  const visit = (id, stack) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) { problem(`dependency cycle: ${[...stack, id].join(' -> ')}`); return; }
    state.set(id, 1);
    for (const d of all.get(id)?.depends ?? []) if (all.has(d)) visit(d, [...stack, id]);
    state.set(id, 2);
  };
  for (const id of all.keys()) visit(id, []);
  // phase gate
  for (const p of phases) {
    const allDone = p.features.length > 0 && p.features.every((f) => f.status === 'done');
    if (p.gate === 'passed' && !allDone) problem(`phase ${p.num}: gate is passed but not every feature is done`);
    if (p.gate === 'passed') {
      const open = bugs.filter((b) => b.phase === p.num && ['S1', 'S2'].includes(b.sev) && b.status !== 'Verified' && b.status !== "Won't fix");
      if (open.length) problem(`phase ${p.num}: gate is passed but open S1/S2 bugs: ${open.map((b) => b.id).join(', ')}`);
    }
  }
  return all;
}

const isDone = (p) => p.features.length > 0 && p.features.every((f) => f.status === 'done') && p.gate === 'passed';

// ---------- bugs ----------
function parseBugs() {
  if (!fs.existsSync(BUGS)) return [];
  const text = read(BUGS);
  const idx = text.indexOf('\n## Entries');
  const entries = idx >= 0 ? text.slice(idx) : '';
  const out = [];
  const re = /### (BUG-(\d+)): (.*)\r?\n([\s\S]*?)(?=\r?\n### BUG-|\s*$)/g;
  let m;
  while ((m = re.exec(entries))) {
    const g = (k) => (m[4].match(new RegExp(`^- ${k}:\\s*(.*)$`, 'm')) || [])[1]?.trim() ?? '';
    out.push({ id: m[1], n: Number(m[2]), title: m[3].trim(), status: g('Status'), sev: g('Severity'), phase: g('Phase').replace(/^P?0?(\d)$/, '0$1') });
  }
  return out;
}

// ---------- generation ----------
function replaceBlock(text, name, content, file) {
  const s = `<!-- ${name}:start -->`;
  const e = `<!-- ${name}:end -->`;
  const i = text.indexOf(s);
  const j = text.indexOf(e);
  if (i < 0 || j < 0 || j < i) { problem(`${file}: markers for "${name}" not found`); return text; }
  return text.slice(0, i + s.length) + '\n' + content.trimEnd() + (content.trim() ? '\n' : '') + text.slice(j);
}

const mark = (s) => (s === 'done' ? 'x' : ' ');
const bar = (done, total) => {
  const n = 10;
  const filled = total ? Math.round((done / total) * n) : 0;
  return '█'.repeat(filled) + '░'.repeat(n - filled);
};

function build(phases, all, bugs) {
  const openBugs = bugs.filter((b) => !['Verified', "Won't fix"].includes(b.status));
  const s12 = openBugs.filter((b) => ['S1', 'S2'].includes(b.sev));
  const totalF = all.size;
  const doneF = [...all.values()].filter((f) => f.status === 'done').length;
  const inProg = [...all.values()].filter((f) => f.status === 'in-progress');
  const donePhases = phases.filter(isDone).length;
  const next = nextFeature(phases, all);

  const summary = [
    `- Features: **${doneF} / ${totalF}** done \`${bar(doneF, totalF)}\``,
    `- Phases: **${donePhases} / ${phases.length}** done (all features done and gate passed)`,
    `- In progress: ${inProg.length ? inProg.map((f) => `\`${f.id}\``).join(', ') : 'none'}`,
    `- Next: ${next ? `\`${next.id}\` ${next.title}` : (doneF === totalF ? 'everything is done' : 'nothing is unblocked, check dependencies')}`,
    `- Open bugs: **${openBugs.length}** (S1/S2: **${s12.length}**), see \`docs/BUGS.md\``,
  ].join('\n');

  const rows = ['| Phase | Title | Milestone | Features | Gate | Status |', '|---|---|---|---|---|---|'];
  for (const p of phases) {
    const d = p.features.filter((f) => f.status === 'done').length;
    const status = isDone(p) ? 'done' : d === p.features.length && p.features.length ? 'gate pending' : d || p.features.some((f) => f.status === 'in-progress') ? 'in progress' : 'not started';
    rows.push(`| ${p.num} | [${p.title}](docs/phases/${p.d}/README.md) | ${p.milestone} | ${d}/${p.features.length} | ${p.gate} | ${status} |`);
  }
  const ms = [];
  for (const name of [...new Set(phases.map((p) => p.milestone))]) {
    const ps = phases.filter((p) => p.milestone === name);
    ms.push(`- [${ps.every(isDone) ? 'x' : ' '}] **${name}** (phases ${ps.map((p) => p.num).join(', ')})`);
  }
  const phasesBlock = ms.join('\n') + '\n\n' + rows.join('\n');

  const feat = [];
  for (const p of phases) {
    feat.push(`\n**Phase ${p.num}: ${p.title}**\n`);
    for (const f of p.features) {
      const done = f.acc.filter((a) => a.done).length;
      feat.push(`- [${mark(f.status)}] \`${f.id}\` [${f.title}](${f.rel}) · ${done}/${f.acc.length}${f.status === 'in-progress' ? ' · in progress' : ''}`);
    }
  }
  return { summary, phasesBlock, features: feat.join('\n').trim(), openBugs };
}

function phaseReadmeBlock(p) {
  return p.features.map((f) => {
    const done = f.acc.filter((a) => a.done).length;
    return `- [${mark(f.status)}] [${f.id} ${f.title}](${path.basename(f.file)}) · ${done}/${f.acc.length}`;
  }).join('\n');
}

function nextFeature(phases, all) {
  for (const p of phases) {
    if (isDone(p)) continue;
    // an earlier phase whose features are done but gate pending blocks the next phase
    const idx = phases.indexOf(p);
    const prevOk = phases.slice(0, idx).every((q) => isDone(q));
    if (!prevOk) return null;
    for (const f of p.features) {
      if (f.status === 'done') continue;
      if (f.depends.every((d) => all.get(d)?.status === 'done')) return f;
    }
    return null;
  }
  return null;
}

function bugsTable(bugs) {
  const open = bugs.filter((b) => !['Verified', "Won't fix"].includes(b.status));
  if (!open.length) return '_No open bugs._';
  const rows = ['| ID | Sev | Phase | Title | Status |', '|---|---|---|---|---|'];
  for (const b of open.sort((a, c) => a.sev.localeCompare(c.sev) || a.n - c.n)) rows.push(`| ${b.id} | ${b.sev} | ${b.phase} | ${b.title} | ${b.status} |`);
  return rows.join('\n');
}

// ---------- main ----------
const phases = loadAll();
const bugs = parseBugs();
const all = validate(phases, bugs);

if (NEXT) {
  const f = nextFeature(phases, all);
  const unfinished = phases.find((p) => !isDone(p));
  if (f) {
    const inProg = [...all.values()].filter((x) => x.status === 'in-progress');
    console.log(`${f.id}\t${f.title}\t${f.rel}`);
    if (inProg.length && !inProg.includes(f)) console.error(`note: ${inProg.map((x) => x.id).join(', ')} is already in progress`);
    process.exit(0);
  }
  if (unfinished && unfinished.features.every((x) => x.status === 'done')) {
    console.log(`GATE\tPhase ${unfinished.num} features are all done. Run /phase-gate ${unfinished.num}.`);
  } else if (!unfinished) {
    console.log('DONE\tAll phases are done.');
  } else {
    console.log('BLOCKED\tNo feature is unblocked. Check dependencies and the phase gate of the previous phase.');
  }
  process.exit(0);
}

if (STATUS) {
  const g = build(phases, all, bugs);
  console.log(g.summary.replace(/`/g, ''));
  process.exit(0);
}

const gen = build(phases, all, bugs);
const maxN = bugs.reduce((m, b) => Math.max(m, b.n), 0);
const nextId = `BUG-${String(maxN + 1).padStart(3, '0')}`;

const changes = [];
function apply(file, fn) {
  if (!fs.existsSync(file)) { problem(`${path.relative(ROOT, file)} not found`); return; }
  const before = read(file);
  const after = fn(before);
  if (before !== after) {
    changes.push(path.relative(ROOT, file));
    if (!CHECK) write(file, after);
  }
}

apply(PROGRESS, (t) => {
  t = replaceBlock(t, 'summary', gen.summary, 'PROGRESS.md');
  t = replaceBlock(t, 'phases', gen.phasesBlock, 'PROGRESS.md');
  t = replaceBlock(t, 'features', gen.features, 'PROGRESS.md');
  return t;
});
for (const p of phases) {
  apply(p.readmePath, (t) => replaceBlock(t, 'features', phaseReadmeBlock(p), `${p.d}/README.md`));
}
apply(BUGS, (t) => {
  t = replaceBlock(t, 'bugs', bugsTable(bugs), 'docs/BUGS.md');
  t = t.replace(/Next ID: \*\*BUG-\d+\*\*/, `Next ID: **${nextId}**`);
  return t;
});

if (CHECK && changes.length) problem(`generated sections are out of date in: ${changes.join(', ')}. Run: node scripts/sync-progress.mjs`);

if (gen.openBugs.some((b) => ['S1', 'S2'].includes(b.sev))) {
  console.error(`warning: ${gen.openBugs.filter((b) => ['S1', 'S2'].includes(b.sev)).length} open S1/S2 bug(s)`);
}

if (problems.length) {
  console.error('Problems found:');
  for (const m of problems) console.error(' - ' + m);
  process.exit(CHECK ? 1 : 1);
}
console.log(CHECK ? 'OK: everything is consistent.' : `Synced. ${changes.length ? 'Updated: ' + changes.join(', ') : 'No changes.'}`);
