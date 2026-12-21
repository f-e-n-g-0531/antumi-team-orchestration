# Antumi 操作指南

仅使用当前会话开放的工具，以实时签名和返回结果为准。不要直接修改数据库。按当前需要查阅派发、跟进或交付部分。

## 新派发

用户点名时先查对应清单，核对名称、ID、能力和可用性。对可能重复的工作，用 `antumi_work_list` 核对原记录。每件新工作给一个唯一的 `ref`，同一次派发重试沿用它。受理后记录返回的 `callId`，后续跟进用它定位。权限不能高于当前会话。

| 场景 | 工具与关键参数 |
| --- | --- |
| @团队、Squad 或 `antumi://squad/<id>` | `antumi_team_list` 核准团队后用 `antumi_team_dispatch`，传 `squadId`、`ref`、`instruction`。团队从干净的 Git 项目当前提交创建独立工作树，不复制主目录改动。 |
| @智能体或单个成员 | `antumi_agent_list` 可用 `query` 定位。用 `antumi_agent_dispatch`，传执行者、`ref`、`instruction`，按下表选模式。 |
| 在独立分支开发并交给用户验收的看板任务 | `antumi_task_dispatch` 传可开发的执行者、`ref`、`title` 和 `brief`。项目须为当前会话中的 Git 项目。需要先规划再执行可用 `plan: true`，计划会自动批准，用户只要方案时不要派发。 |

单个成员和看板任务都从 `antumi_agent_list` 选择执行者。有 ID 的配置传 `profileId`，本机外部智能体传 `agent`，二选一。先看能力与额度，跳过额度耗尽的候选。外部智能体的 `model`、`effort` 只从当前清单选，或省略使用默认值。点名对象不可用时保留用户选择并说明阻塞。

### 成员模式与启动时机

| 模式 | 写入范围与时机 |
| --- | --- |
| `capability: readOnly`（默认） | 立即开始，不传 `scope`。保持被审文件稳定，禁止会写回的检查。 |
| `capability: develop`，`workspace: shared`（默认工作区） | 当前回合结束后启动。用 `scope` 列出可写目录，包含命令产出路径，使用相对首个项目的路径或绝对路径。目录互不重叠的委派可并发，省略范围会占用整个项目。 |
| `capability: develop`，`workspace: worktree` | 立即从当前提交创建独立分支，不传 `scope`。要求单个可写 Git 项目、工作区干净且无未跟踪文件。每份工作树需单独初始化，要求成员提交成果并返回分支和提交号。 |

例如前后端分别只写 `web/` 和 `api/`，但测试都会重写根目录的 `coverage/`。可用测试参数把输出改到各自范围内，或由主会话在交回后统一跑测试。共享写入目录必须计入范围。

团队和看板任务派发完毕后结束回合。成员派发后可处理不冲突的独立工作，无事可做就结束回合。结果自动交回，无需轮询。

## 跟进已有工作

查进度优先用 `antumi_work_list`，它不会消耗自动交回的结果。确需读取某类详情才用 `antumi_agent_status`、`antumi_team_status` 或 `antumi_task_status`。这里读到的完成结果不会再次投递，应当场复核。

| 情况 | 操作 |
| --- | --- |
| `waits: caller` | 用提问消息里的 `callId`、`questionId` 和答案字段 `answer` 调用 `antumi_agent_reply`。信息不足时先问用户。 |
| `waits: owner` | 用户专属操作或决定，只说明待处理项，不代批。 |
| 成员执行中需要纠偏 | `antumi_agent_steer` 传 `callId` 和 `text`。只有插话被拒且必须立刻纠正时才考虑 `interrupt: true`，当前步骤可能丢失。 |
| 成员失败或取消，原任务仍需继续 | 查明原因，尊重用户取消决定。条件恢复且允许续跑时用 `antumi_agent_resume`。已完成、未成功启动或达到续跑上限时不适用。 |
| 看板任务有补充要求或需要返修 | 先答待处理问题，再用 `antumi_task_message` 传原 `callId` 和 `text`。待验收或失败的任务也可继续。 |
| 用户对特定成员提出长期要求 | 仅对有 `profileId` 的成员使用 `antumi_agent_remember`，按适用范围选 `project` 或 `everywhere`，用 `text` 记录一句事实。临时目标与进度留在原任务。 |

## 交付与复核

- 共享目录检查当前差异。成员独立工作树和团队交付先重读最新版本，核对提交、目标分支和主目录改动，在授权内用 `git merge` 逐个合并，解决冲突并复验。
- 看板任务在交付分支验证，保留用户验收。没有有效提交、版本变化或证据不足时，按原工作项处理，不能把 `review` 或 `ended` 当作通过。
- 按 [主会话复核](../SKILL.md#主会话复核) 检查结果，不自动推送或接受任务。
