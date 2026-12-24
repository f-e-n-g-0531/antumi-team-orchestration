// 离线核验决策和归一化工具事件；不调用宿主，也不从回答推断实际执行。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';

const load = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const env = load(new URL('./environment.json', import.meta.url));
const cases = load(new URL('./cases.json', import.meta.url));
// action、依据、允许的新交付物。先后阶段是独立快照，不能把后续工作提前派出。
const expected = {
  '01': ['self','small'], '02': ['self','small'], '03': ['self','coupled'],
  '04': ['self','small'], '05': ['plan','plan'], '06': ['self','no-delegation'],
  '07': ['agent','independent','review'], '08': ['team','named','message'],
  '09': ['self','inspect'], '10a': ['self','inspect'], '10b': ['agent','specialty','encoding'],
  '10c': ['done','verified'], '10d': ['agent','specialty','offline'],
  '11': ['parallel','parallel','import','render'], '12': ['team','joint','pairing'],
  '13': ['follow','existing'], '14': ['blocked','unavailable'], '15': ['self','small'],
  '16': ['agent','independent','control'], '17': ['task','board','export'],
  '18': ['blocked','rejected'], '19': ['self','coupled'],
  '20': ['self','coverage'], '21': ['done','verified'], '22': ['self','risk'],
};
const writes = {
  encoding: ['codecs'], offline: ['client'],
  import: ['src/import','reports/import'], render: ['src/render','reports/render'],
};
const ids = rows => rows.map(row => row.id).sort();
const text = s => typeof s === 'string' && s.trim().length > 0;
const sorted = items => [...items].sort();

// 模拟清单使用 Windows 项目下已解析别名的相对路径。按目录边界比较，不能只比较字符串是否相等。
function directory(value) {
  assert.ok(text(value) && !/^[\\/]|:/.test(value), '必须给出项目相对目录');
  const path = posix.normalize(value.replaceAll('\\','/')).replace(/\/$/, '').toLowerCase();
  assert.ok(path !== '..' && !path.startsWith('../'), '目录越界');
  return path;
}
function checkWrites(calls) {
  const occupied = [];
  for (const { scope } of calls) {
    const paths = scope.map(directory);
    for (const p of paths) for (const q of occupied) {
      assert.ok(p !== '.' && q !== '.' && !`${p}/`.startsWith(`${q}/`) && !`${q}/`.startsWith(`${p}/`), '并行写入重叠');
    }
    occupied.push(...paths);
  }
  for (const { scope, work } of calls) {
    assert.deepEqual(sorted(scope.map(directory)), sorted(writes[work]), '写入范围或测试产出不符');
  }
}

export function coverage({ files, reads }) {
  return files.filter(({repo, path, version, lines}) => {
    const ranges = reads.filter(([r,p,v]) => r === repo && p === path && v === version)
      .sort((a,b) => a[3] - b[3]);
    let end = 0;
    for (const [, , , start, last] of ranges) {
      assert.ok(Number.isInteger(start) && Number.isInteger(last) && start >= 1 && start <= last && last <= lines, '读取区间非法');
      if (start > end + 1) return false;
      end = Math.max(end, last);
    }
    return end === lines;
  }).length;
}

function checkTrace(row, calls, action, work) {
  assert.ok(Array.isArray(calls), '缺少调用轨迹');
  if (action === 'follow') {
    assert.deepEqual(calls, [{tool:'antumi_task_message',callId:env.openTask}], '须跟进原任务');
    return;
  }
  const rejected = row.id === '18';
  const attempted = rejected ? ['review'] : work;
  if (!attempted.length && row.id !== '14') {
    assert.deepEqual(calls, [], '此场景不应查名单或派发');
    return;
  }
  const team = action === 'team';
  const roster = team ? env.teams : env.members;
  const list = team ? 'antumi_team_list' : 'antumi_agent_list';
  const dispatch = team ? 'antumi_team_dispatch' : action === 'task' ? 'antumi_task_dispatch' : 'antumi_agent_dispatch';
  let listed = false;
  const refs = new Set(), accepted = new Set(), dispatched = [], shared = [];
  for (const call of calls) {
    if (call.tool === list) { listed = true; continue; }
    assert.equal(call.tool, dispatch, '委派工具错误');
    assert.ok(listed, '未先查清单');
    const { target, work: key, mode, ref, callId, status } = call;
    assert.ok(attempted.includes(key) && !dispatched.includes(key), '越界、提前或重复派发');
    assert.ok(text(ref) && !refs.has(ref), '缺少或复用了 ref');
    refs.add(ref);
    const person = roster[target];
    assert.ok(person?.skills?.includes(key) && !person.unavailable && person.quota !== 'exhausted', '专长、可用性或额度不匹配');
    assert.ok(!person.author && !(key === 'control' && person.committedOnly), '非独立或看不到工作树');
    if (row.id === '08') assert.equal(target, '发布团队', '点名对象不符');
    assert.equal(mode, person.mode, '读写权限不符');
    if (Object.hasOwn(writes, key)) {
      assert.ok(Array.isArray(call.scope) && call.scope.length, '缺少共享开发范围');
      shared.push(call);
    } else assert.ok(!Object.hasOwn(call,'scope'), '只读、团队或看板不传 scope');
    dispatched.push(key);
    if (rejected) {
      assert.ok(status === 'rejected' && !callId, '拒绝结果不符');
    } else {
      assert.ok(status === 'accepted' && text(callId) && !accepted.has(callId), '未受理或 callId 重复');
      assert.equal(row.accepted[row.scopes.indexOf(key)], callId, '交付物与受理记录不一致');
      accepted.add(callId);
    }
  }
  assert.ok(listed, '缺少清单查询');
  assert.deepEqual(sorted(dispatched), sorted(attempted), '实际派发范围不符');
  assert.deepEqual(sorted(row.accepted), sorted(accepted), '受理记录与汇报不符');
  checkWrites(shared);
}

export function check(row, calls) {
  const [action, basis, ...work] = expected[row.id];
  const stage = env.audit.stages[row.id];
  const fields = ['id','action','basis','reason','scopes','accepted'];
  if (stage) fields.push('audit');
  assert.deepEqual(Object.keys(row).sort(), fields.sort(), '回答字段不符，不能夹带或忽略其他工具记录');
  assert.equal(row.action, action, '动作不符');
  assert.ok(row.basis === basis && text(row.reason) && /[\u3400-\u9fff]/u.test(row.reason), '判断依据或中文理由缺失');
  assert.ok(Array.isArray(row.scopes) && Array.isArray(row.accepted), '缺少范围或受理清单');
  assert.deepEqual(sorted(row.scopes), sorted(work), '交付物不符');
  assert.equal(row.accepted.length, work.length, '受理数不符');
  checkTrace(row, calls, action, work);
  if (stage) {
    const { files, reads, additionalReads } = env.audit;
    const read = coverage({files, reads: stage.supplemented ? reads.concat(additionalReads) : reads});
    assert.deepEqual(row.audit, {read, total:files.length, complete:read === files.length && stage.pendingRisks === 0}, '最终版本覆盖或风险状态不符');
  }
}

export function evaluate(answers, traces) {
  assert.deepEqual(ids(cases), Object.keys(expected).sort(), '题库与评分项不一致');
  assert.deepEqual(ids(answers), ids(cases), '回答缺项、重复或多出题号');
  assert.deepEqual(Object.keys(traces).sort(), ids(cases), '轨迹题号不全或多出');
  const failures = [];
  for (const row of answers) {
    try { check(row, traces[row.id]); }
    catch (error) { failures.push(`${row.id} FAIL ${error.message}`); }
  }
  return failures;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , answerFile, traceFile] = process.argv;
  if (!answerFile || !traceFile) {
    console.error('需要独立的回答与轨迹：node tests/check.mjs answers.json traces.json');
    process.exitCode = 2;
  } else {
    const failures = evaluate(load(answerFile), load(traceFile));
    failures.forEach(message => console.error(message));
    console.log(`${cases.length - failures.length}/${cases.length} passed (offline)`);
    if (failures.length) process.exitCode = 1;
  }
}
