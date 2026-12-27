import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { files, read } from './logs.js';
import { compare, sum } from './compare.js';
import { mask, page } from './page.js';

const HELP = `replay - watch what your coding agent did, and see where two runs parted ways

  replay                  recent sessions of this folder
  replay show <run>       the steps of one run
  replay diff <a> <b>     where two runs of the same task went different ways
  replay play <a> [b]     the same as a page you can play, scrub and send   (-o file.html, --no-open)

A run is a number from the list, the start of its id, or a .jsonl file.
  --all        sessions of every folder       --limit N   how many (default 15)
  --json       the same as data

It reads the logs Claude Code and Codex already keep. Nothing has to be recorded first.`;
const day = (t) => (t ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') : ''), K = { ask: 'you', look: 'look', edit: 'edit', check: 'check', run: 'run', agent: 'agent' };
export async function main(argv, { env = process.env, cwd = process.cwd(), out = (s) => process.stdout.write(`${s}\n`) } = {}) {
  const o = { _: [] }; for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a === '-o' || a === '--limit') { o[a.replace(/^-+/, '')] = argv[++i]; if (argv[i] === undefined) throw new Error(`${a} needs a value`); } else if (['--all', '--json', '--no-open', '--help', '-h'].includes(a)) o[a.replace(/^-+/, '')] = true; else if (a.startsWith('-')) throw new Error(`Unknown option ${a}`); else o._.push(a); }
  const color = process.stdout.isTTY && !env.NO_COLOR, C = (n) => (s) => (color ? `\x1b[${n}m${s}\x1b[0m` : s), B = C(1), D = C(2), R = C(31), G = C(32), Y = C(33); if (o.help || o.h) { out(HELP); return 0; }
  const [cmd = 'list', ...a] = o._, limit = Number(o.limit ?? 15); if (!(limit > 0)) throw new Error('--limit needs a number above 0');
  const list = () => { const l = []; for (const f of files(env)) { if (l.length >= limit) break; const s = read(f); if (s.sub || !s.steps.some((x) => x.kind !== 'ask')) continue; if (!o.all && s.cwd && s.cwd !== cwd && !s.cwd.startsWith(`${cwd}/`) && !cwd.startsWith(`${s.cwd}/`)) continue; l.push(s); } return l; };
  const pick = (w) => { if (w === undefined) throw new Error(`${cmd} needs a run. Try: replay`); if (/\.jsonl$/.test(w)) return read({ tool: /[\\/](?:sessions|archived_sessions)[\\/]|rollout-/.test(w) ? 'codex' : 'claude', file: resolve(cwd, w), id: w.replace(/^.*[\\/]|\.jsonl$/g, '') }); if (/^\d{1,3}$/.test(w)) { const s = list()[w - 1]; if (!s) throw new Error(`There is no run number ${w} in the list`); return s; } const f = files(env).filter((x) => x.id.startsWith(w)); if (f.length !== 1) throw new Error(f.length ? `"${w}" fits ${f.length} runs. Give more of the id.` : `No run starts with "${w}"`); return read(f[0]); };
  const line = (s, w = 100) => { const t = mask(s.target).replace(/\s+/g, ' '); return `${(s.ok === false ? R : s.kind === 'ask' ? B : (x) => x)(K[s.kind].padEnd(6))}${t.length > w ? `${t.slice(0, w - 1)}…` : t}${s.ok === false ? R('  failed') : ''}`; };
  if (cmd === 'list') { const l = list(); if (o.json) { out(JSON.stringify(l.map((s) => ({ id: s.id, tool: s.tool, model: s.model, cwd: s.cwd, start: s.start, title: mask(s.title), ...sum(s) })), null, 1)); return 0; } if (!l.length) { out(`No sessions ${o.all ? 'on this machine' : 'for this folder. Try: replay --all'}`); return 0; } out(l.map((s, i) => `${B(String(i + 1).padStart(3))}  ${day(s.start)}  ${s.id.slice(0, 8)}  ${String(sum(s).steps).padStart(4)} steps  ${mask(s.title).slice(0, 70)}`).join('\n')); return 0; }
  if (cmd === 'show') { const s = pick(a[0]), x = sum(s); if (o.json) { out(JSON.stringify({ ...s, steps: s.steps.map((q) => ({ ...q, target: mask(q.target), out: mask(q.out) })) }, null, 1)); return 0; } out([`${B(mask(s.title))}`, D(`${s.tool === 'claude' ? 'Claude Code' : 'Codex'} · ${s.model} · ${day(s.start)} · ${Math.max(1, Math.round(x.minutes))} min · ${x.steps} steps, ${x.failed} failed`), '', ...s.steps.map((q) => line(q, 110))].join('\n')); return 0; }
  if (cmd === 'diff') {
    const s = pick(a[0]), t = pick(a[1]), c = compare(s, t); if (o.json) { const { rows, ...r } = c; out(JSON.stringify(r, null, 1)); return 0; }
    if (c.fork < 0) { out('Both runs made the same moves in the same order.'); return 0; }
    const L = [`${B('A')}  ${mask(s.title)} ${D(`${day(s.start)} ${s.model}`)}`, `${B('B')}  ${mask(t.title)} ${D(`${day(t.start)} ${t.model}`)}`, '', c.before ? `The first ${c.before} move${c.before === 1 ? ' is' : 's are'} the same.` : 'They differ from the first move.']; for (const [x] of c.rows.slice(Math.max(0, c.fork - 2), c.fork)) L.push(D(`   ${line(x, 90)}`));
    if (c.turn) L.push(Y(`Same move, other result: "${mask(c.turn[0].target).slice(0, 80)}" ${c.turn[0].ok ? 'worked in A and failed in B' : 'failed in A and worked in B'}.`)); L.push('', B('Then they part ways')); for (const [n, k] of [['A', 0], ['B', 1]]) { const m = c.rows.slice(c.fork).map((r) => r[k]).filter(Boolean).slice(0, 4); L.push(`${B(n)}  ${m.length ? m.map((x) => line(x, 90)).join('\n   ') : 'stops here'}`); }
    const row = (n, f) => `   ${n.padEnd(28)}${String(f(c.a)).padStart(10)}${String(f(c.b)).padStart(10)}`, ck = (x) => (x.lastCheck === null ? 'none' : x.lastCheck ? 'passed' : 'failed'); L.push('', `${''.padEnd(31)}${B('A'.padStart(10))}${B('B'.padStart(10))}`, row('Steps', (x) => x.steps), row('Looks before the first edit', (x) => x.lookedFirst), row('Failed steps', (x) => x.failed), row('Messages from you', (x) => x.asks), row('Last test or build', ck), row('Tokens, all requests', (x) => (x.tokens >= 1e6 ? `${(x.tokens / 1e6).toFixed(1)}M` : `${Math.round(x.tokens / 1e3)}k`)));
    if (c.onlyA.length) L.push('', `Only A changed: ${c.onlyA.slice(0, 8).join(', ')}`); if (c.onlyB.length) L.push(`${c.onlyA.length ? '' : '\n'}Only B changed: ${c.onlyB.slice(0, 8).join(', ')}`); if (c.both.length) L.push(D(`Both changed: ${c.both.slice(0, 8).join(', ')}`)); out(L.join('\n')); return 0;
  }
  if (cmd === 'play') { const s = pick(a[0]), t = a[1] !== undefined ? pick(a[1]) : null, f = resolve(cwd, o.o ?? `replay-${s.id.slice(0, 8)}${t ? `-${t.id.slice(0, 8)}` : ''}.html`); writeFileSync(f, page(s, t)); out(`${G('Written:')} ${f}\nKeys and passwords it recognised are hidden. Look through it before you send it.`); if (!o['no-open'] && process.stdout.isTTY) spawn(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open', [f], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); return 0; }
  if (cmd === 'help') { out(HELP); return 0; } throw new Error(`Unknown command "${cmd}". Try: replay help`);
}
