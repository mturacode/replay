/** Two calls are the same move when they do the same kind of thing to the same thing. */
const key = (s) => `${s.kind} ${s.target.replace(/\s+/g, ' ').replace(/\/tmp\/\S+|\b[0-9a-f]{12,}\b/g, '~').trim()}`;
const near = (a, b) => key(a) === key(b) || (a.kind === 'ask' && b.kind === 'ask' && a.target.slice(0, 200) === b.target.slice(0, 200));

/** Lines up two runs (longest common subsequence) into rows [a|null, b|null]. */
export function align(a, b) {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = near(a[i], b[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const rows = []; let i = 0, j = 0; while (i < n || j < m) { if (i < n && j < m && near(a[i], b[j])) rows.push([a[i++], b[j++]]); else if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) rows.push([a[i++], null]); else rows.push([null, b[j++]]); } return rows;
}
export function sum(s) {
  const c = (k) => s.steps.filter((x) => x.kind === k), edits = c('edit').filter((x) => x.ok !== false), files = [...new Set(edits.flatMap((x) => x.target.split(', ')).filter(Boolean))], checks = c('check'), first = s.steps.findIndex((x) => x.kind === 'edit');
  return { steps: s.steps.filter((x) => x.kind !== 'ask').length, asks: c('ask').length, looks: c('look').length, lookedFirst: s.steps.slice(0, first < 0 ? undefined : first).filter((x) => x.kind === 'look').length, files, failed: s.steps.filter((x) => x.ok === false).length, checks: checks.length, lastCheck: checks.length ? checks.at(-1).ok : null, tokens: s.tokens, minutes: (s.end - s.start) / 6e4 };
}
export function compare(a, b) {
  const rows = align(a.steps, b.steps), fork = rows.findIndex(([x, y]) => !x || !y), later = fork < 0 ? [] : rows.slice(fork), A = sum(a), B = sum(b), of = (k) => later.map((r) => r[k]).find(Boolean) ?? null;
  // The same move with another outcome often explains the fork.
  const turn = rows.slice(0, fork < 0 ? undefined : fork).findLast(([x, y]) => x && y && x.ok !== null && y.ok !== null && x.ok !== y.ok) ?? null;
  return { rows, fork, before: fork < 0 ? rows.length : fork, a: A, b: B, wentA: of(0), wentB: of(1), turn, onlyA: A.files.filter((f) => !B.files.includes(f)), onlyB: B.files.filter((f) => !A.files.includes(f)), both: A.files.filter((f) => B.files.includes(f)) };
}
