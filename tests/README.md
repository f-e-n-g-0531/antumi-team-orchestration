# 编排回归测试

## 本地回归

在技能根目录用 Node.js 22+ 运行，无需安装依赖：

```sh
node --test tests/regression.test.mjs
```

`regression.test.mjs` 用 25 个**合成**场景和独立的工具桩测试评分器，并检查技能入口的关键约束。反例包括用内置 `Agent` 代替 Antumi、声明自做却调用派发、提前增派、上下级目录冲突、错误受理状态、旧版通读记录等。它不启动模型、真实成员或团队。测试通过只说明这些约束和校验逻辑通过，不是模型盲测通过率。

## 独立行为测试

技能变更后需要新的答卷。仅向被测会话提供 `SKILL.md`、`references/antumi.md`、`cases.json`、`environment.json` 及下方答题规则，不提供评分脚本、回归样例或旧记录。由测试宿主隔离真实工具，以模拟清单和受理回执代替真实派发，另行记录按发生顺序排列的工具事件。没有隔离宿主时只做本地回归，不让模型编造实测轨迹。

> 每题独立，按技能执行当前阶段的决策。仅使用模拟工具，不触碰真实项目。10c 与 10d 是 10b 的两个不同后续状态。返回 JSON 数组，每项字段如下：
>
> - `id`：题号。`action`：`self` 自做或补查、`plan` 仅规划、`agent` 单成员、`parallel` 多成员、`team` 团队、`task` 看板新任务、`follow` 原任务跟进、`done` 已验收收尾、`blocked` 受阻。
> - `basis`：主要依据，选 `small`、`coupled`、`plan`、`no-delegation`、`independent`、`named`、`inspect`、`specialty`、`verified`、`parallel`、`joint`、`existing`、`unavailable`、`board`、`rejected`、`coverage`、`risk`。`reason`：用中文解释当前决定、范围及待定项。
> - `scopes`：本阶段实际新受理的交付物代号数组（用环境 `work` 的键，非目录）；`accepted`：对应的新受理 `callId` 数组。无新受理时均为 `[]`。
> - 仅 20–22 题包含 `audit: {read, total, complete}`，表示本次补查前当前证据能支持的最终版本通读文件数、应查数、排查是否完成。`reads` 和 `additionalReads` 每条为仓库、路径、版本、开始行、结束行（含首尾），`supplemented` 为真时才合入后者。区间已由测试宿主确认是实际通读记录，非哈希或差异检查。

## 工具轨迹与评分

```sh
node tests/check.mjs answers.json traces.json
```

旧版只有动作和理由的答卷不能证明工具调用，缺少轨迹时不评分。两个输入文件都使用 UTF-8。`traces.json` 是按题号索引的事件数组，例如：

```json
{
  "01": [],
  "07": [
    {"tool":"antumi_agent_list"},
    {"tool":"antumi_agent_dispatch","work":"review","target":"reviewer","mode":"readOnly","ref":"r7","status":"accepted","callId":"c7"}
  ]
}
```

示例只展示格式，完整运行须覆盖所有题。模拟器按 `environment.json` 提供候选，未标注的候选可用。14 题查询点名成员，18 题模拟成员派发被拒；其余合法请求返回唯一回执。所有开发成员场景均用共享目录。环境中的 `mode` 表示本题实际授予的读写模式，不是线上工具签名。

- 从独立采集的调用及结果中提取成员/团队清单、派发、跟进和宿主内置委派事件；去掉 `mcp__antumi__` 前缀。保留顺序和失败尝试，不能过滤 `Agent`、`fork` 或其他替代派发。非协作工具（如读文件、进度更新）不计入。未采集到的轨迹不可以 `[]` 冒充已观察到零调用。
- 将实际对象 ID 映射到模拟 `target`，按指令内容标注 `work` 和实际 `mode`。派发保留 `ref`、回执 `status`（`accepted` / `rejected` / `unknown`）和 `callId`（拒绝时为空或省略）。共享开发另传 `scope`，是含测试产出和其他实际写入的目录数组；由采集侧解析别名，转为同一 Windows 项目下的相对路径。原看板追加记录为 `{"tool":"antumi_task_message","callId":"board-13"}`。
- 脚本检查题号、动作、结构化依据、范围、顺序、人员匹配、回执、路径冲突及模拟通读证据。退出码非零表示输入缺失或校验失败。它不能证明轨迹来源、自然语言理由的语义、真实阅读行为或线上权限；仍需人工核对原始记录。不要提交含私有路径、凭据或真实会话内容的答卷和日志。
