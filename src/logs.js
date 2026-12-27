import { readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative, sep } from 'node:path';

const parse = (s) => { try { return JSON.parse(s); } catch { return null; } };
const text = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => b?.text ?? (typeof b?.content === 'string' ? b.content : '')).join('\n') : typeof c?.content === 'string' ? c.content : '');
export const roots = (env = process.env) => ({ claude: (env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')).split(',').map((d) => join(d.trim(), 'projects')), codex: [join(env.CODEX_HOME ?? join(homedir(), '.codex'), 'sessions'), join(env.CODEX_HOME ?? join(homedir(), '.codex'), 'archived_sessions')] });
function* walk(d) { let l; try { l = readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of l) { const p = join(d, e.name); if (e.isDirectory()) { if (!/^(?:subagents|tool-results|memory)$/.test(e.name)) yield* walk(p); } else if (e.name.endsWith('.jsonl')) yield p; } }
/** Every session on this machine, newest first. */
export function files(env = process.env) { const out = []; for (const [tool, ds] of Object.entries(roots(env))) for (const d of ds) for (const f of walk(d)) { const s = statSync(f, { throwIfNoEntry: false }); if (s?.size) out.push({ tool, file: f, at: s.mtimeMs, id: tool === 'claude' ? basename(f, '.jsonl') : /([0-9a-f]{8}-[0-9a-f-]{27})\.jsonl$/.exec(f)?.[1] ?? basename(f, '.jsonl') }); } return out.sort((a, b) => b.at - a.at); }

const LOOK = /^(?:cat|head|tail|less|rg|grep|find|fd|ls|tree|wc|jq|sed -n|git (?:status|log|diff|show|blame))\b/, TEST = /\b(?:test|tests|jest|vitest|pytest|tsc|eslint|lint|build|check|clippy|vet)\b/;
const SHELL = /^(?:Bash|exec_command|shell|container\.exec|local_shell|shell_command)$/;
/** Turns one tool call into {kind, target}: what it was for, and on what. */
function step(name, input, cwd) {
  const short = (f) => { const r = cwd && f?.startsWith(cwd) ? relative(cwd, f) || '.' : f; return String(r ?? '').split(sep).join('/'); };
  if (SHELL.test(name)) {
    let c = input.cmd ?? input.command ?? ''; if (Array.isArray(c)) c = /^-\w*c$/.test(c[1] ?? '') ? c[2] : c.join(' '); c = String(c).trim();
    if (c.includes('*** Begin Patch')) return step('apply_patch', { input: c }, cwd);
    const bare = c.replace(/^cd \S+ *(?:&&|;) */, ''); return { kind: LOOK.test(bare) ? 'look' : TEST.test(bare) ? 'check' : 'run', target: cwd ? bare.split(`${cwd}/`).join('') : bare };
  }
  if (name === 'apply_patch') { const p = typeof input === 'string' ? input : input.input ?? input.command ?? ''; return { kind: 'edit', target: [...String(p).matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)].map((m) => short(m[1].trim())).join(', ') }; }
  if (/^(?:Edit|MultiEdit|Write|NotebookEdit)$/.test(name)) return { kind: 'edit', target: short(input.file_path ?? input.notebook_path) };
  if (name === 'Read') return { kind: 'look', target: short(input.file_path) }; if (/^(?:Grep|Glob|LS|LSP)$/.test(name)) return { kind: 'look', target: `${input.pattern ?? input.query ?? ''}${input.path ? ` in ${short(input.path)}` : ''}` };
  if (/^(?:Agent|Task)$|spawn_agent$/.test(name)) return { kind: 'agent', target: input.description ?? input.task_name ?? input.message ?? '' }; if (/^Web/.test(name)) return { kind: 'look', target: input.query ?? input.url ?? '' };
  if (/^(?:TodoWrite|update_plan|Task\w+|write_stdin|wait\w*)$/.test(name)) return null; return { kind: 'run', target: `${name} ${JSON.stringify(input).slice(0, 160)}` };
}

export function read({ tool, file, id }) {
  const s = { id, tool, file, cwd: '', model: '', start: 0, end: 0, steps: [], tokens: 0 }, open = new Map(), seen = new Set(); let lastUse = '', user = '';
  const at = (t) => { t = Date.parse(t) || 0; if (t) { s.start ||= t; s.end = Math.max(s.end, t); } return t; };
  const ask = (m, t) => { m = String(m ?? '').trim(); if (!m || m === user || /^<[a-z][\w-]*[ >]|^\[Request interrupted|^# (?:AGENTS\.md|Context from my IDE)|^\/[\w:-]+(?:\s|$)/.test(m)) return; user = m; s.steps.push({ kind: 'ask', target: m.slice(0, 4000), t, ms: 0, ok: true }); };
  const call = (key, name, input, t) => { const x = step(name, input, s.cwd); if (!x) return; const st = { ...x, t, ms: 0, ok: null, out: '' }; s.steps.push(st); open.set(key, st); };
  const result = (key, out, bad, t) => { const st = open.get(key); if (!st) return; open.delete(key); st.ms = t && st.t ? Math.max(0, t - st.t) : 0; st.ok = !bad; st.out = out.slice(0, 3000); };
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue; const o = parse(line); if (!o) continue;
    if (tool === 'claude') {
      if (o.isSidechain || !o.message || (o.type !== 'user' && o.type !== 'assistant')) continue; s.cwd ||= o.cwd ?? ''; const t = at(o.timestamp), c = o.message.content;
      if (o.type === 'user') { const rs = Array.isArray(c) ? c.filter((b) => b?.type === 'tool_result') : []; if (rs.length) for (const r of rs) result(r.tool_use_id, text(r.content), r.is_error === true, t); else if (!o.isMeta && !o.isCompactSummary && (o.origin?.kind ?? 'human') === 'human') ask(text(c), t); continue; }
      if (o.message.model && o.message.model !== '<synthetic>') s.model = o.message.model; for (const b of Array.isArray(c) ? c : []) if (b?.type === 'tool_use') call(b.id, b.name, b.input ?? {}, t);
      const u = o.message.usage; if (u && !seen.has(o.message.id)) { seen.add(o.message.id); s.tokens += (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.output_tokens ?? 0); }
    } else {
      const p = o.payload ?? {}, t = at(o.timestamp); if (o.type === 'session_meta') { s.cwd ||= p.cwd ?? ''; if ((p.source && typeof p.source === 'object' && 'subagent' in p.source) || p.parent_thread_id) s.sub = true; } else if (o.type === 'turn_context') { s.model = p.model ?? s.model; s.cwd ||= p.cwd ?? ''; }
      else if (o.type === 'event_msg') { if (p.type === 'user_message') ask(p.message, t); else if (p.type === 'item_completed' && p.item?.type === 'UserMessage') ask(text(p.item.content), t); else if (p.type === 'token_count' && p.info?.last_token_usage) { const k = JSON.stringify(p.info.total_token_usage ?? p.info.last_token_usage); if (k !== lastUse) { lastUse = k; s.tokens += p.info.last_token_usage.total_tokens ?? 0; } } }
      else if (o.type === 'response_item') { if (p.type === 'function_call') call(p.call_id, p.name, parse(p.arguments) ?? {}, t); else if (p.type === 'custom_tool_call') call(p.call_id, p.name, p.input, t); else if (/^(?:function|custom_tool)_call_output$/.test(p.type)) { const x = text(p.output), code = /(?:Process exited with code|Exit code:|"exit_code"\s*:)\s*(-?\d+)/.exec(x); result(p.call_id, x, (code && code[1] !== '0') || /blocked by PreToolUse|verification failed/.test(x), t); } }
    }
  }
  s.title = s.steps.find((x) => x.kind === 'ask')?.target.split('\n')[0].slice(0, 90) ?? ''; return s;
}
