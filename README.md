![agent-dotfiles: one setup for every coding agent. Portable skills, rules and hooks for Claude Code and Codex.](assets/banner.svg)

[![CI](https://github.com/piruin/agent-dotfiles/actions/workflows/ci.yml/badge.svg)](https://github.com/piruin/agent-dotfiles/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

I use two coding agents, [Claude Code](https://code.claude.com/docs) and
[Codex](https://github.com/openai/codex), on several machines. I want them to behave the same
everywhere: write code the same way, talk to me the same way, and follow the same git routine.
This repository is that setup: skills, rules and hooks, kept in one place. Take all of it or pick
single pieces.

## A change, from session start to merge

```mermaid
flowchart LR
    A[Session starts] -->|session-start-sync| B[Plan]
    B -->|pair-programming:<br/>check the plan| C[Implement]
    C -->|pair-programming:<br/>check-in per step| C
    C -->|rules<br/>pair-programming:<br/>review the change| D[Commit]
    D -->|commit-hygiene<br/>fresh-review<br/>pre-push hooks| E[Push]
    E --> F[Pull request]
    F -->|pair-programming:<br/>review each fix| F
    F -->|lgtm / rubber-stamp| G[Merged]
```

When a session starts, the [`git-guards`](#hooks) hook fetches and rebases the branch if it fell
behind its upstream. The [rules](#rules) shape how the agent plans, writes and talks: small,
readable code, one decision asked at a time, no AI attribution in commits or PRs.

When you ask for it, [`pair-programming`](skills/pair-programming/SKILL.md) brings in the other
agent (Codex for Claude Code, Claude Code for Codex) as a read-only navigator. With only one of
the two CLIs installed, a second session of that agent navigates, and `PAIR_PARTNER=claude|codex`
forces the choice. The navigator checks the plan, follows each step through check-ins, asks
questions and looks for edge cases. It reviews every change before it is committed, fixes after
fresh-review or CI included, in one session that keeps its context and the bigger picture until
the task is done.

Before pushing, [`commit-hygiene`](skills/commit-hygiene/SKILL.md) folds same-topic commits
together, and a hook runs the repository's pre-commit checks on what the push adds. `git push` is
also blocked until [`fresh-review`](plugins/git-guards/skills/fresh-review/SKILL.md) has reviewed
HEAD in a fresh subagent that never saw the conversation. The same subagent then checks the fixes
for its findings.

Once a pull request is reviewed, [`/lgtm`](skills/lgtm/SKILL.md) merges your own and cleans up the
branch, worktree and linked issues. [`rubber-stamp`](skills/rubber-stamp/SKILL.md) gives other
people's pull requests a quick review and merges them, one or a batch, in dependency order.

## Quick start

Everything, on a new machine. Copy [`profiles/piruin.txt`](profiles/piruin.txt) to
`profiles/<you>.txt` first if you want a different set of [rules](#rules).

```powershell
git clone https://github.com/piruin/agent-dotfiles $HOME\agent-dotfiles
npx skills add piruin/agent-dotfiles --skill '*' -a claude-code -a codex -g -y
& $HOME\agent-dotfiles\install.ps1 -Profile piruin
```

```sh
git clone https://github.com/piruin/agent-dotfiles ~/agent-dotfiles
npx skills add piruin/agent-dotfiles --skill '*' -a claude-code -a codex -g -y
~/agent-dotfiles/install.sh piruin
```

Then:

1. In Claude Code, install the hooks plugin:

   ```text
   /plugin marketplace add piruin/agent-dotfiles
   /plugin install git-guards@agent-dotfiles
   ```

2. In Codex, open `/hooks` and trust the new hooks. Codex does not run them until you do.
3. Install the [skills from other authors](#skills-from-other-authors).

After pushing a change from any machine, update the others:

```powershell
git -C $HOME\agent-dotfiles pull
npx skills update -g -y
& $HOME\agent-dotfiles\install.ps1 -Profile piruin
```

## Pick single pieces

### Skills

| Skill | What it does |
| --- | --- |
| [`commit-hygiene`](skills/commit-hygiene/SKILL.md) | Squashes same-topic commits before a push, keeps distinct topics apart |
| [`lgtm`](skills/lgtm/SKILL.md) | `/lgtm`: merges your own reviewed PR, tidies up its linked issues, cleans up the branch and worktree |
| [`rubber-stamp`](skills/rubber-stamp/SKILL.md) | Quick review for non-critical or already-reviewed work: reviews, approves and merges other people's pull requests, one or a batch, in dependency order |
| [`fresh-review`](plugins/git-guards/skills/fresh-review/SKILL.md) | Hands a change to a fresh subagent with no conversation context for an independent review; bundled with the `git-guards` plugin |
| [`pair-programming`](skills/pair-programming/SKILL.md) | `/pair-programming`: the agent you opened writes the code, the other one (Claude Code or Codex) checks plans and reviews changes read-only, in a `PAIR:` session that keeps its context until `close` |

Install one, several or all of them, for one or both agents:

```sh
npx skills add piruin/agent-dotfiles --skill lgtm -a claude-code -a codex -g
npx skills add piruin/agent-dotfiles --skill '*' -a claude-code -a codex -g
```

`pair-programming` needs the CLI of at least one of the two agents on `PATH` and signed in (the
CLI bundled in a desktop app does not count), and `node` on `PATH`. The work
happens in a git worktree, which the skill creates when it starts in the main checkout: the
partner reads the same worktree, and a worktree keeps its session apart from other work.
`/pair-programming` on its own has the partner check the plan, review the work after each step and
before each commit, and then review each later fix until the change is merged. Each of those is a
partner call, from seconds to minutes; the reply says how long it took. Text after the command
is the task for the agent, not a message for the partner: `/pair-programming analyze issue 118
and plan the fix` runs the same round on that task. Only text addressed to the partner, such as
`ask the partner whether …`, goes to it as written. Fixes made in a later session reach the
partner when you run `/pair-programming <instruction>` there and name the task's topic or branch.
Claude Code runs the skill's script without a prompt through the skill's `allowed-tools`.
For Codex, the installer writes `~/.codex/rules/pair-programming.rules` to allow the same
script. The partner's session ID is kept in the worktree's git directory until
`/pair-programming close`.

### Rules

Each file in [`rules/`](rules) is a standalone instruction in plain Markdown.

| Rule | What it tells the agent |
| --- | --- |
| [`no-attribution`](rules/no-attribution.md) | Never add Claude or AI attribution to commits, PRs or documents |
| [`check-repo-templates`](rules/check-repo-templates.md) | Follow the repository's issue and PR templates |
| [`clean-code`](rules/clean-code.md) | Readable, simple code; comments explain why, not what; behavior-focused tests |
| [`software-design`](rules/software-design.md) | Deliberate dependencies and boundaries, no abstraction without a reason |
| [`communication`](rules/communication.md) | Answers that stand on their own, with no opaque references or redundant summaries |
| [`decision-rounds`](rules/decision-rounds.md) | Ask decisions one at a time, with a briefing and a recommended option |
| [`loop-discipline`](rules/loop-discipline.md) | Stop retrying what already failed and ask instead |
| [`operations`](rules/operations.md) | Reproducible infrastructure work, approval before risky operations |
| [`windows-shell`](rules/windows-shell.md) | On Windows, give commands for PowerShell 5.1 |
| [`session-title`](rules/session-title.md) | Rename a session started from an issue or PR link after that issue |
| [`technical-writing`](rules/technical-writing.md) | Use the `asd-ste100` skill on text the reader must understand or follow, not on text that persuades |
| [`acceptance-criteria`](rules/acceptance-criteria.md) | Write acceptance criteria as goals; suggest a better way to meet the goal when a prescribed solution is worse, impossible or too costly, and ask before changing it |
| [`work-notes`](rules/work-notes.md) | Keep TODOs, unfinished work and work history out of documents for other readers; put them in the issue, PR or worklog |

A profile in [`profiles/`](profiles) lists the rules to load, one name per line. Copy
[`profiles/piruin.txt`](profiles/piruin.txt) to `profiles/<you>.txt`, remove what you do not want,
and run the installer with your profile name:

```powershell
git clone https://github.com/piruin/agent-dotfiles $HOME\agent-dotfiles
& $HOME\agent-dotfiles\install.ps1 -Profile <you>
```

```sh
git clone https://github.com/piruin/agent-dotfiles ~/agent-dotfiles
~/agent-dotfiles/install.sh <you>
```

On the first run the installer appends its rules to `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`.
If those files already contain copies of the same rules, remove the old copies by hand. After a
`git pull`, rerun the installer so Codex gets the new rules.

### Hooks

The `git-guards` plugin:

| Hook | When | What it does |
| --- | --- | --- |
| [`session-start-sync.sh`](plugins/git-guards/scripts/session-start-sync.sh) | Session start | Fetches and rebases the current branch when it is behind its upstream; never blocks the session, and skips a pair-programming partner |
| [`pre-push-check.sh`](plugins/git-guards/scripts/pre-push-check.sh) | Before `git push` | Runs the repository's pre-commit hooks on the files the push adds; blocks on failure, or when the repository has a pre-commit config but `pre-commit` is not on `PATH` |
| [`pre-push-review-check.sh`](plugins/git-guards/scripts/pre-push-review-check.sh) | Before `git push` | Blocks until HEAD has been reviewed with the bundled `fresh-review` skill; skips a HEAD that is already on a remote, and does not check other branches named in the push |

Requirements: `sh` and `git` on `PATH` (Git for Windows provides both), and `pre-commit` for the
push check.

**Claude Code:** install the plugin as in the [quick start](#quick-start). It ships the
`fresh-review` skill the review check needs, so nothing else has to be installed.

**Codex:** the installer writes [`codex/hooks.json`](codex/hooks.json) to `~/.codex/hooks.json`
when that file does not exist yet; otherwise merge it in by hand. An older copy that still names
`pre-pr-review-check.sh` must point to `pre-push-review-check.sh` instead: the missing script
disables the review check and, where `sh` is dash, can block every tool call. Then open `/hooks` in
Codex and trust the hooks, and install the skill the review check needs:

```sh
npx skills add piruin/agent-dotfiles --skill fresh-review -a codex -g
```

### Skills from other authors

Skills I use without changes are not copied here. Install them from the original repository:

| Source | Skills | Install |
| --- | --- | --- |
| [unclecatvn/agent-skills](https://github.com/unclecatvn/agent-skills) | `odoo-16` to `odoo-19`, `odoo-workflow`, `odoo-commit` | `npx skills add unclecatvn/agent-skills --skill 'odoo-*' -a claude-code -a codex -g` |
| [thananon/9arm-skills](https://github.com/thananon/9arm-skills) | `scrutinize` | `npx skills add thananon/9arm-skills --skill scrutinize -a claude-code -a codex -g` |
| [danyuchn/asd-ste100-skill](https://github.com/danyuchn/asd-ste100-skill) | `asd-ste100`, used by the `technical-writing` rule | `npx skills add danyuchn/asd-ste100-skill -a claude-code -a codex -g` |
| [upstash/context7](https://github.com/upstash/context7) | `find-docs`, plus a documentation-lookup rule | `npx ctx7 setup --cli --claude --codex` |

<details>
<summary>How the installer works</summary>

The installer writes the profile's rules into both agents' global instructions:

- **Claude Code**: `~/.claude/CLAUDE.md` gets one `@import` per rule pointing into the clone,
  so a `git pull` updates the rules without reinstalling.
- **Codex**: `~/.codex/AGENTS.md` gets a copy of the rules, because Codex has no imports.
  That is why it needs a rerun after a `git pull`.

It only replaces the block between `<!-- agent-dotfiles:start -->` and
`<!-- agent-dotfiles:end -->` and keeps the rest of each file, such as the block
`npx ctx7 setup` adds.

On Windows, Codex runs hooks through `cmd.exe`, so `install.ps1` points them at Git for Windows'
`sh.exe`.

</details>

## Contributing

`pre-commit install` once after cloning. The hooks format Markdown with
[markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2) and check links with
[lychee](https://github.com/lycheeverse/lychee). CI runs the same hooks on every push and pull
request, and weekly to catch links that broke without a commit.

## Credits

`fresh-review` is inspired by `scrutinize` in
[thananon/9arm-skills](https://github.com/thananon/9arm-skills), rewritten to always run the
review in a fresh subagent.

## License

[MIT](LICENSE)
