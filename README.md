# antumi-team-orchestration

一个与团队清单解耦、可跨宿主复用的多智能体编排技能。

它不写死团队名称、成员数量、Profile/Squad ID、模型或固定路由。每次执行时，智能体会先读取当前真实可用的团队、智能体和任务，再根据任务能力需求选择最小足够方案；没有合适团队或委派工具时，可以自动降级为单智能体处理或给出人工分工方案。

## 核心原则

- **方法，而不是花名册**：技能正文只保存可复用的编排方法，不保存某次配置的快照。
- **运行时发现**：团队、角色、模型、权限和工作负载都以实时工具结果为准。
- **最小足够**：优先直接处理；只有确有独立工作流、专业能力缺口或独立复核需求时才委派。
- **清晰归属**：按文件、模块、仓库或问题边界拆分，写入范围互不重叠。
- **证据验收**：以真实测试、构建、退出码、差异和运行结果为准，不以智能体自述为完成证明。
- **安全降级**：没有合适团队、没有委派工具或能力不可用时，明确说明限制并继续做能做的部分，不虚构调度。
- **宿主可移植**：Antumi 工具只是可选适配器，也可以映射到其他智能体框架、任务板或 worktree 机制。

## 文件

- `SKILL.md`：技能正文，包含 YAML frontmatter 和完整编排流程。
- `README.md`：用途、安装方式和设计说明。

## 安装

### Antumi

1. 在 Antumi 的 Skills 页面选择导入本地技能目录（本仓库根目录）。
2. 将 `antumi-team-orchestration` 激活给需要使用的 Agent（例如 `codex`）。
3. 在**新会话**中生效。

### OpenViking / 其他支持 SKILL.md 的技能宿主

导入或安装本仓库根目录。宿主能够识别 `SKILL.md` 的 YAML frontmatter 时，会读取技能名称和触发描述。

### 通用使用

如果宿主没有原生 Skills 机制，可以把 `SKILL.md` 作为系统提示、开发者指令或项目级工作流文档加载。技能不依赖 Antumi 才能使用。

## Antumi 可选适配

当当前 Antumi 会话实际暴露对应工具时，可按以下映射执行：

- `antumi_team_list`：发现当前团队或 Squad
- `antumi_agent_list`：发现当前智能体和 Profile
- `antumi_work_list`：检查已有工作，避免重复派发
- `antumi_agent_dispatch` / `antumi_team_dispatch` / `antumi_task_dispatch`：派发单智能体、团队或看板任务
- `antumi_agent_status` / `antumi_team_status` / `antumi_task_status`：检查状态
- `antumi_agent_steer` / `antumi_agent_resume` / `antumi_task_message`：跟进已有工作

如果某个分类没有在当前会话开放，就视为不可用，不伪造调用，也不直接修改 Antumi 数据库。

## 适用场景

- 多步骤、多角色或可并行的研发与调查任务
- 需要独立复核、质量门禁或安全检查的工作
- 使用多个任务、智能体或工作树协作，但仍希望保持最小团队和清晰验收
- 团队结构经常变化，不希望每次调整都修改技能正文的环境