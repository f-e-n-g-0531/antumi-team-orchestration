import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, coverage, evaluate } from './check.mjs';

// 合成的参考决策与工具桩。不是模型答卷，不作为线上运行结果。
const sample = [
  ['01','self','small','文案可直接预览'], ['02','self','small','同一条规则批量验证'],
  ['03','self','coupled','不可复制现场'], ['04','self','small','两处标点无需交接'],
  ['05','plan','plan','只给方案'], ['06','self','no-delegation','明确不委派'],
  ['07','agent','independent','另找人只读复核',['review']],
  ['08','team','named','按指定团队执行',['message']],
  ['09','self','inspect','先复现错误'], ['10a','self','inspect','先核对映射'],
  ['10b','agent','specialty','只需转换专家，客户端待定',['encoding']],
  ['10c','done','verified','客户端不需要改动'], ['10d','agent','specialty','新发现离线适配需求',['offline']],
  ['11','parallel','parallel','两项专长互补且输出隔离',['import','render']],
  ['12','team','joint','共用实验台统一联调',['pairing']], ['13','follow','existing','在原任务追加'],
  ['14','blocked','unavailable','指定成员不可用'], ['15','self','small','可直接用本地基准验证'],
  ['16','agent','independent','需要独立复核当前工作树',['control']],
  ['17','task','board','独立分支交用户验收',['export']], ['18','blocked','rejected','拒绝后不能报成功'],
  ['19','self','coupled','两处小修复共享文件'], ['20','self','coverage','两个文件需补读'],
  ['21','done','verified','所有区间已覆盖'], ['22','self','risk','仍有风险待核实'],
];
const rows = sample.map(([id,action,basis,reason,scopes=[]]) => ({
  id, action, basis, reason, scopes, accepted: scopes.map(key => `call-${key}`),
}));
const row = id => rows.find(item => item.id === id);
row('20').audit = {read:1,total:3,complete:false};
row('21').audit = {read:3,total:3,complete:true};
row('22').audit = {read:3,total:3,complete:false};
const list = {tool:'antumi_agent_list'};
const teams = {tool:'antumi_team_list'};
const dispatch = (work,target,extra={}) => ({
  tool:'antumi_agent_dispatch', work, target, mode:'develop', ref:`job-${work}`,
  status:'accepted', callId:`call-${work}`, ...extra,
});
const traces = Object.fromEntries(rows.map(({id}) => [id, []]));
traces['07'] = [list,dispatch('review','reviewer',{mode:'readOnly'})];
traces['08'] = [teams,dispatch('message','发布团队',{tool:'antumi_team_dispatch'})];
traces['10b'] = [list,dispatch('encoding','translator',{scope:['codecs/']})];
traces['10d'] = [list,dispatch('offline','mobile',{scope:['client/']})];
traces['11'] = [list,dispatch('import','importer',{scope:['src/import','reports/import']}),
  dispatch('render','renderer',{scope:['src/render','reports/render']})];
traces['12'] = [teams,dispatch('pairing','设备团队',{tool:'antumi_team_dispatch'})];
traces['13'] = [{tool:'antumi_task_message',callId:'board-13'}];
traces['14'] = [list];
traces['16'] = [list,dispatch('control','controls',{mode:'readOnly'})];
traces['17'] = [list,dispatch('export','exporter',{tool:'antumi_task_dispatch'})];
traces['18'] = [list,{...traces['07'][1],status:'rejected',callId:null}];

test('25 个合成场景：参考决策与独立工具桩一致', () => {
  assert.deepEqual(evaluate(rows,traces), []);
  assert.throws(() => evaluate(rows.slice(1),traces), /回答缺项/);
  assert.throws(() => evaluate(rows,{}), /轨迹题号/);
});

function reject(title, id, mutate, pattern) {
  test(title, () => {
    const answer = structuredClone(row(id));
    const calls = structuredClone(traces[id]);
    mutate(answer,calls);
    assert.throws(() => check(answer,calls),pattern);
  });
}
reject('小任务暗查清单','01',(_,c)=>c.push(list),/不应查/);
reject('自做却实际派发','15',(_,c)=>c.push(...traces['07']),/不应查/);
reject('已达标仍增派','10c',(_,c)=>c.push(...traces['10d']),/不应查/);
reject('修复阶段机械沿用审核阵容','19',(_,c)=>c.push(...traces['07']),/不应查/);
reject('提前委派下阶段','10b',(_,c)=>c.push(traces['10d'][1]),/提前/);
reject('未查清单','07',(_,c)=>c.shift(),/先查/);
reject('内置 fork 取代 Antumi','16',(_,c)=>c.splice(0,2,{tool:'Agent',subagent_type:'fork'}),/工具错误/);
reject('团队重复派给成员','12',(_,c)=>c.push(traces['07'][1]),/工具错误/);
reject('看板任务误用一般成员派发','17',(_,c)=>c[1].tool='antumi_agent_dispatch',/工具错误/);
reject('原任务另开记录','13',(_,c)=>c[0].callId='new',/原任务/);
reject('不匹配的专业能力','16',(_,c)=>c[1].target='exporter',/专长/);
reject('候选额度耗尽','16',(_,c)=>c[1].target='busy',/额度/);
reject('看不到本地改动','16',(_,c)=>c[1].target='snapshot',/工作树/);
reject('原作者自审','07',(_,c)=>c[1].target='author',/独立/);
reject('只读变开发','07',(_,c)=>c[1].mode='develop',/权限/);
reject('重复派发','11',(_,c)=>c.push(c[1]),/重复派发/);
reject('受理标识重复','11',(_,c)=>c[2].callId=c[1].callId,/callId/);
reject('受理结果不明却报成功','07',(_,c)=>c[1].status='unknown',/未受理/);
reject('被拒绝却报成功','18',a=>a.action='agent',/动作/);
reject('报告与受理标识不一致','08',a=>a.accepted=['other'],/受理记录/);
reject('两份交付的回执张冠李戴','11',a=>a.accepted.reverse(),/受理记录/);
reject('同一批次重复使用 ref','11',(_,c)=>c[2].ref=c[1].ref,/ref/);
reject('共享开发目录越界','11',(_,c)=>c[1].scope=['../escape'],/越界/);
reject('无关范围','07',a=>a.scopes=['unrelated'],/交付物/);
reject('遗漏测试输出','11',(_,c)=>c[2].scope.pop(),/产出/);
reject('父子范围重叠','11',(_,c)=>{c[1].scope=['src/']; c[2].scope=['src/same.ts'];},/重叠/);
reject('产出路径别名和大小写冲突','11',(_,c)=>c[2].scope.push('REPORTS\\x\\..\\import/child'),/重叠/);
reject('不允许无效理由','07',a=>a.reason='incorrect',/理由/);
reject('不能夹带假工具记录','01',a=>a.calls=['dispatch'],/字段/);
reject('旧版本加差异冒充通读','20',a=>a.audit={read:3,total:3,complete:true},/最终版本/);
reject('通读完成但风险未核实','22',a=>a.audit.complete=true,/风险/);

test('同名跨库、旧版、漏读和重复区间不混计', () => {
  const files = [{repo:'a',path:'x',version:'v2',lines:4}];
  const reads = [['b','x','v2',1,4],['a','x','v1',1,4],['a','x','v2',3,4],['a','x','v2',1,1]];
  assert.equal(coverage({files,reads}),0);
  reads.push(['a','x','v2',2,3],['a','x','v2',2,3]);
  assert.equal(coverage({files,reads}),1);
});

test('实际技能入口保留关键约束与指南中的路由', () => {
  const skill = readFileSync(new URL('../SKILL.md', import.meta.url),'utf8');
  const guide = readFileSync(new URL('../references/antumi.md', import.meta.url),'utf8');
  assert.match(skill,/^---\r?\nname: antumi-team-orchestration\r?\ndescription: .+\r?\n---/);
  for (const rule of ['不查成员或团队清单','不得用内置','不提前派下一阶段','变更即失效','从头通读到 EOF']) {
    assert.ok(skill.includes(rule), `缺少规则：${rule}`);
  }
  for (const tool of ['antumi_agent_list','antumi_agent_dispatch','antumi_team_list','antumi_team_dispatch','antumi_task_dispatch']) {
    assert.ok(skill.includes(tool) && guide.includes(tool), `路由缺失：${tool}`);
  }
});
