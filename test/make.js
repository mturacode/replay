import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
/** Writes sessions in the real log shapes. A step is [tool, input, output, failed] or a string: a message from the person. */
export function claude(dir, id, cwd, steps, { start = Date.UTC(2026, 11, 20, 9), model = 'claude-opus-5-6' } = {}) {
  let t = start, n = 0; const L = [], w = (o) => L.push(JSON.stringify({ sessionId: id, cwd, timestamp: new Date(t).toISOString(), ...o }));
  for (const s of steps) { t += 9000; if (typeof s === 'string') { w({ type: 'user', message: { role: 'user', content: s } }); continue; } const [name, input, out = '', bad = false] = s, k = `toolu_${n++}`; w({ type: 'assistant', message: { id: `m${n}`, model, content: [{ type: 'tool_use', id: k, name, input }], usage: { input_tokens: 400, cache_read_input_tokens: 21000 + n * 900, output_tokens: 180 } } }); t += 4000; w({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: k, content: out, is_error: bad }] } }); }
  const d = join(dir, 'projects', cwd.replace(/\W/g, '-')); mkdirSync(d, { recursive: true }); const f = join(d, `${id}.jsonl`); writeFileSync(f, `${L.join('\n')}\n`); return f;
}
export function codex(dir, id, cwd, steps, { start = Date.UTC(2026, 11, 21, 9), model = 'gpt-6-sol' } = {}) {
  let t = start, n = 0; const L = [], w = (type, payload) => L.push(JSON.stringify({ timestamp: new Date(t).toISOString(), type, payload })); w('session_meta', { id, cwd }); w('turn_context', { model, cwd });
  for (const s of steps) { t += 9000; if (typeof s === 'string') { w('event_msg', { type: 'user_message', message: s }); continue; } const [name, input, out = '', bad = false] = s, k = `call_${n++}`; if (name === 'apply_patch') w('response_item', { type: 'custom_tool_call', name, call_id: k, input }); else w('response_item', { type: 'function_call', name, call_id: k, arguments: JSON.stringify(input) }); t += 4000; w('response_item', { type: name === 'apply_patch' ? 'custom_tool_call_output' : 'function_call_output', call_id: k, output: `Process exited with code ${bad ? 1 : 0}\n${out}` }); w('event_msg', { type: 'token_count', info: { last_token_usage: { total_tokens: 24000 }, total_token_usage: { total_tokens: 24000 * (n + 1) } } }); }
  const d = join(dir, 'sessions', '2026', '12', '21'); mkdirSync(d, { recursive: true }); const f = join(d, `rollout-2026-12-21T09-00-00-${id}.jsonl`); writeFileSync(f, `${L.join('\n')}\n`); return f;
}
export const A = '11111111-1111-4111-8111-111111111111', B = '22222222-2222-4222-8222-222222222222';
/** The same request twice. One run reads the test first. The other edits right away. */
export const story = (cwd) => { const ask = 'The cart total is wrong when a coupon is used. Fix it.', p = (f) => join(cwd, f); return {
  a: [ask, ['Bash', { command: 'git status' }, 'clean'], ['Read', { file_path: p('src/cart.js') }, 'export function total(items, coupon) {...}'], ['Read', { file_path: p('test/cart.test.js') }, "test('coupon applies before tax')"], ['Read', { file_path: p('src/tax.js') }, 'export const addTax = ...'], ['Edit', { file_path: p('src/cart.js') }, 'ok'], ['Bash', { command: 'npm test' }, '12 passed']],
  b: [ask, ['Bash', { command: 'git status' }, 'clean'], ['Read', { file_path: p('src/cart.js') }, 'export function total(items, coupon) {...}'], ['Edit', { file_path: p('src/cart.js') }, 'ok'], ['Bash', { command: 'npm test' }, '2 failed: coupon applies before tax', true], ['Edit', { file_path: p('test/cart.test.js') }, 'ok'], ['Bash', { command: 'npm test' }, '12 passed']] }; };
