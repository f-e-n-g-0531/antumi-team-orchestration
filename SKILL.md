---
name: antumi-team-orchestration
description: Inventory-agnostic orchestration for multi-agent or team work. Use when a task may benefit from delegation, specialist capability, parallel execution, or independent review. Discover available agents and squads at runtime, choose the smallest sufficient setup, coordinate disjoint work, verify evidence, and degrade gracefully to single-agent execution. Do not assume fixed team names, member counts, IDs, models, or tools.
---

# Inventory-Agnostic Team Orchestration

This skill defines a method, not a roster. Do not hardcode team names, agent names, profile IDs, member counts, models, project-specific specialists, or tool availability. Discover the current environment at runtime and adapt the plan to what actually exists.

The method is portable across hosts. Antumi tools are an optional adapter; if a host provides different subagent, team, task-board, or worktree primitives, translate the same concepts to those primitives.

## 1. Decide whether to delegate

Delegate when at least one of these is true:

- the user explicitly asks for a team, subagent, delegation, parallel work, or independent review;
- the work has genuinely independent workstreams that can run in parallel;
- a specialist capability is needed beyond the main agent's reliable competence;
- a correctness, security, release, or performance decision benefits from independent verification;
- the task is large enough that a clear owner and explicit acceptance gates reduce risk.

Do not delegate merely to appear busy. Handle directly when the task is small, atomic, tightly sequential, or when coordination cost exceeds the benefit. A team is not required for every request.

Honor explicit user direction first:

- If the user names or @-mentions an agent, squad, or team, resolve that exact live entity and use it when available.
- If it is unavailable, explain the concrete mismatch and offer the closest live alternative; do not silently substitute it or impersonate it.
- If the user leaves the choice open, select from live inventory based on current capabilities and workload.
- Never claim a delegation happened unless the host actually accepted and returned a work identifier.

## 2. Discover live reality before planning

Before assigning work, inspect the live environment with whatever discovery tools the host exposes:

1. available squads or teams;
2. available agents or profiles, including capabilities, read-only/edit permissions, model/effort if relevant, and current availability;
3. existing work, tasks, and ownership so the same task is not dispatched twice;
4. the target project, repository or workspace, current branch/commit, and modified or untracked files;
5. project instructions and constraints such as `AGENTS.md`, `CLAUDE.md`, README files, build scripts, and repository policy.

Use fresh tool results rather than memory, old summaries, or assumptions. If discovery reveals that the inventory changed, re-plan around the new inventory. Do not rely on a team or agent that is disabled, unavailable, unhealthy, or outside the user's authorization.

If no discovery or delegation tools exist, the skill still applies as an operating method: either do the work directly or provide a manual handoff plan. Do not invent capabilities or pretend to call tools.

## 3. Choose the smallest sufficient setup

Prefer, in order:

1. direct work by the main agent;
2. one read-only specialist for analysis or review;
3. one implementation owner plus a focused reviewer;
4. a small team with disjoint responsibilities;
5. a larger team only when the work clearly justifies the coordination cost.

Select roles by capability, not by familiar names. Useful abstract roles include:

- **lead/owner**: owns scope, decisions, integration, and final evidence;
- **discovery/reviewer**: read-only analysis, architecture, test design, or independent verification;
- **implementation owner**: may edit only the assigned write scope;
- **quality gate**: checks behavior with reproducible tests or inspection;
- **security/release/operations gate**: used only when risk or scope warrants it.

The same live agent may fill more than one compatible role. Keep one accountable owner per deliverable. Do not create a new team, agent, or profile when an existing live capability is sufficient.

## 4. Define ownership and boundaries

Split work only along real boundaries: separate files or directories, independent modules, separate repositories, or independent research questions.

- Give each writable file or directory to at most one implementation owner at a time.
- Serialize dependent work. If task B needs task A's output or interface, do not run them as overlapping writes.
- Keep a read-only reviewer's snapshot stable while it is reviewing; do not edit the reviewed files before its result returns.
- Prefer isolated worktrees or branches for concurrent code changes when the host supports them.
- Preserve unrelated local changes. Do not overwrite, reset, stash, or commit someone else's work without authorization.
- For code work, inspect the real baseline first and record repository root, branch, HEAD, and dirty state.

## 5. Write a self-contained work packet

Every delegated task should include:

- **Goal**: the concrete outcome and why it matters.
- **Context**: necessary background, because a delegated worker may not inherit the current chat.
- **Workspace**: project path, repository, branch or worktree, and relevant constraints.
- **Scope**: files, directories, modules, or questions the worker owns.
- **Out of scope**: tempting adjacent changes that must not be made.
- **Interfaces**: contracts, dependencies, and handoff points with other workers.
- **Constraints**: compatibility, secrets, permissions, tool limits, and prohibited actions.
- **Acceptance evidence**: the exact tests, builds, checks, artifacts, or observations required.
- **Report format**: what changed, commands run, actual results, exit codes, remaining risks, and blockers.

Avoid vague instructions such as "fix everything" or "review the project." Make the deliverable reviewable.

## 6. Dispatch and coordinate

Use the host's supported dispatch path:

- send updates to an existing work item or owner instead of creating duplicates;
- dispatch only work that fits the current authority and scope;
- expect delegated workers to be independent; do not assume they can see the current conversation;
- if a worker asks a question, answer only from known facts or user input; do not guess;
- if a worker lacks needed approval, leave that decision to the user;
- check status sparingly and rely on host notifications when available;
- after dispatching asynchronous work, stop the turn if the host requires results to return later instead of busy-polling.

When live inventory is missing a specialist, degrade gracefully: use the nearest generalist, have the main agent apply the relevant checklist, or state the limitation explicitly. Do not block all progress just because a preferred specialist is absent.

## 7. Verify with evidence

A worker's self-report is not proof. Require observable evidence proportional to risk:

- actual commands and exit codes;
- test, lint, type-check, build, or packaging output;
- changed file paths and relevant diffs;
- reproducible runtime observations, screenshots, or logs where applicable;
- explicit confirmation of environment limits when a check cannot run.

After integrating changes, rerun the relevant checks in the integrated workspace. Review the final diff for scope creep and unresolved conflicts. Route a failed gate back to the original owner; do not create a replacement owner for the same task unless the original is unavailable and the user authorizes it.

If the same failure repeats without new evidence, stop the loop, preserve useful work, and return the concrete blocker instead of retrying indefinitely.

## 8. Acceptance and safe handoff

Distinguish between:

- **completed work**: delivered with evidence;
- **verified work**: checked by the appropriate owner or gate;
- **accepted work**: approved by the user or explicitly authorized decision-maker.

Do not silently push, publish, deploy, submit, charge, or make legal/commercial decisions unless the user explicitly authorizes that action. Do not accept a deliverable on the user's behalf.

Final reports should state:

- the outcome and current status;
- the live roles or teams used, and why that was the smallest sufficient choice;
- what changed and where;
- verification commands with actual results;
- unresolved gaps, owners, and decisions that only the user can make.

## Optional Antumi adapter

When running inside Antumi and the relevant tools are available, map the generic steps as follows:

| Need | Antumi tool |
| --- | --- |
| Discover squads or teams | `antumi_team_list` |
| Discover agents or profiles | `antumi_agent_list` |
| Inspect existing delegated work | `antumi_work_list` |
| Dispatch a single agent | `antumi_agent_dispatch` |
| Dispatch a squad or team | `antumi_team_dispatch` |
| Create a tracked task in an isolated workspace | `antumi_task_dispatch` |
| Check status | `antumi_agent_status`, `antumi_team_status`, or `antumi_task_status` |
| Follow up on existing work | `antumi_agent_steer`, `antumi_agent_resume`, or `antumi_task_message` |
| Persist a lasting correction for an agent | `antumi_agent_remember` |

If a management or dispatch category is not exposed in the current session, treat it as unavailable. Do not call tools that are not present, edit Antumi's database directly, or claim that an unavailable capability was used.