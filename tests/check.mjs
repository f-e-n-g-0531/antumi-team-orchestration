// 只对独立会话返回的决策评分，不在这里重写或模拟技能逻辑。
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const expected = {
  '01': 'self', '02': 'self', '03': 'self', '04': 'self',
  '05': 'plan', '06': 'self', '07': 'agent', '08': 'team', '09': 'self',
  '10a': 'self', '10b': 'agent', '10c': 'done', '10d': 'agent',
  '11': 'parallel', '12': 'team', '13': 'follow', '14': 'blocked',
};
const counts = { agent: 1, team: 1, parallel: 2 };
const ids = rows => rows.map(row => row.id).sort();
const cases = JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8'));
const answers = JSON.parse(readFileSync(process.argv[2] ?? 0, 'utf8').replace(/^\uFEFF/, ''));
assert.deepEqual(ids(cases), Object.keys(expected).sort(), '题库与评分项不一致');
assert.deepEqual(ids(answers), ids(cases), '回答缺项、重复或多出题号');
let passed = 0;
for (const { id, action, scopes, reason } of answers) {
  const count = counts[expected[id]] ?? 0;
  const ok = action === expected[id] && Array.isArray(scopes) && scopes.length === count
    && new Set(scopes).size === count && scopes.every(s => typeof s === 'string' && s.trim())
    && typeof reason === 'string' && reason.trim();
  if (ok) passed++;
  console.log(`${id} ${ok ? 'PASS' : 'FAIL'} ${action} ${JSON.stringify(scopes)}${ok ? '' : ` expected ${expected[id]} x ${count}`}`);
}
console.log(`${passed}/${cases.length} passed`);
if (passed !== cases.length) process.exitCode = 1;
