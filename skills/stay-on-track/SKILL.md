---
name: stay-on-track
description: Recover progress in Codex when work repeats without new evidence, decisions keep reopening, or a long task needs a durable checkpoint. Use when the user reports looping, spinning, repeated attempts, or requests a handoff. Do not activate solely because a task is long or a command fails once.
metadata:
  source: https://github.com/thananon/9arm-skills/blob/main/skills/productivity/qwenchance/SKILL.md
  adaptation: Codex workflow; no Qwen or external skill dependency
---

# Stay on Track

Recover forward progress while preserving the user's objective, existing authorization, and applicable project instructions. Apply this workflow when progress stalls; do not add a checklist to every ordinary step.

## Recognize a loop

Suspect a loop when successive actions produce no new evidence and the next action repeats the same approach, or when a rejected hypothesis or settled decision is reopened without new facts.

Re-reading a changed file, checking exact details, verifying a fix, polling a running operation, or retrying a transient failure for a concrete reason can be legitimate. Judge the purpose and expected information gain rather than matching command text alone.

## Change the next action

1. Identify the blocker, established facts, rejected approaches, and the next unresolved question. Keep this brief; communicate it when it helps the user understand a delay or change of direction.
2. Choose the smallest action that can distinguish competing explanations or advance the task: inspect the actual failure, narrow the reproduction, consult the relevant source, or test a different hypothesis.
3. Before repeating a failed action, identify what changed or why a retry is likely to help. Do not rerun a deterministic failure unchanged. Bound transient retries according to the tool and operation; confirm state before retrying a mutation that might already have succeeded.
4. After two unsuccessful attempts at the same approach, reassess the hypothesis and method before continuing. This is a reassessment point, not a requirement to stop after a fixed total number of attempts. Continue independently when evidence supports a distinct, authorized next step.
5. Ask the user only when missing information, access, approval, or a consequential preference prevents safe and correct progress. State the concrete blocker and ask the minimum necessary question. Continue independent work while awaiting the answer when possible.

Keep unresolved required work visible. Do not silently drop it or claim completion because another part succeeded.

## Turn deliberation into evidence

When a decision keeps reopening, record the current conclusion and its supporting evidence once. For a reversible choice, choose a reasonable default, act, and observe. For a consequential choice, gather the missing evidence or request the necessary decision.

Do not impose a word limit on internal reasoning or treat prolonged thought as proof that the task is underspecified. Report concise decisions, observations, and next actions rather than private reasoning.

## Preserve continuity in long tasks

Use context information actually exposed by the environment; do not invent a remaining-token estimate. Counts of files, turns, or remaining steps alone do not establish that context is nearly full.

For substantial work, keep a concise checkpoint in an existing project-approved task record when available, or in `work/stay-on-track-checkpoint.md` in the current workspace. Update it at meaningful milestones, before a likely context transition, or when important decisions would otherwise be lost. Avoid secrets and large copied logs.

Capture only what is useful to resume:

- Objective, scope, user constraints, and accepted decisions.
- Files changed and current state, including branch and uncommitted changes when relevant.
- Checks actually run and their results; distinguish unverified behavior.
- Failed approaches and evidence that rules them out.
- Outstanding required work, blockers, and the next concrete action.
- Relevant artifact locations and any pending user decision.

When the environment indicates an approaching context transition, preserve the checkpoint and relevant artifacts at a safe boundary. Follow the host's compaction and continuation behavior; continue the same task after automatic compaction. Do not force a new chat or stop merely because a checkpoint was written. If no context indicator is available, use checkpoints without claiming that context is nearly full.

When the user explicitly requests a handoff, provide the checkpoint and a concise continuation prompt identifying its location and the next action. No separate handoff skill or host-specific clear command is required. Saving a checkpoint does not authorize a commit, push, deployment, or external message.

Adapted from thananon/9arm-skills, `qwenchance` (source above). This variant is an instruction-only Codex skill and requires no Qwen runtime, API key, or additional skill.
