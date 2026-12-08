# agent-dotfiles

Dotfiles for coding agents: the skills, rules and hooks I use with both
[Claude Code](https://code.claude.com/docs) and [Codex](https://github.com/openai/codex),
kept in one place so every machine gets the same setup. Take all of it or pick single pieces.

| Part | What it is | How it is installed |
| --- | --- | --- |
| [`skills/`](skills) | Skills I wrote or modified | `npx skills add` |
| [`rules/`](rules) | Always-on instructions, plain Markdown for any agent | `install.ps1` / `install.sh` with a profile |
| [`profiles/`](profiles) | Which rules a person loads | read by the installer |
| [`plugins/git-guards/`](plugins/git-guards) | Git guard hooks | Claude Code plugin; [`codex/hooks.json`](codex/hooks.json) for Codex |

## Skills

| Skill | What it does |
| --- | --- |
| [`commit-hygiene`](skills/commit-hygiene/SKILL.md) | Squashes same-topic commits before a push, keeps distinct topics apart |
| [`lgtm`](skills/lgtm/SKILL.md) | `/lgtm`: merges the reviewed PR, updates its linked issues, cleans up the branch and worktree |
| [`stay-on-track`](skills/stay-on-track/SKILL.md) | Breaks out of loops and keeps a checkpoint on long tasks |

Install one, several or all of them, for one or both agents:

```sh
npx skills add piruin/agent-dotfiles --skill lgtm -a claude-code -a codex -g
npx skills add piruin/agent-dotfiles --skill '*' -a claude-code -a codex -g
```

### Skills from other authors

Skills I use without changes are not copied here. Install them from the original repository:

| Source | Skills |
| --- | --- |
| [mattpocock/skills](https://github.com/mattpocock/skills) | `codebase-design`, `diagnosing-bugs`, `domain-modeling`, `grilling`, `grill-me`, `grill-with-docs`, `handoff`, `implement`, `improve-codebase-architecture`, `prototype`, `research`, `tdd`, `teach`, `to-issues`, `to-prd`, `triage`, `writing-great-skills`, `ask-matt`, `setup-matt-pocock-skills` |
| [thananon/9arm-skills](https://github.com/thananon/9arm-skills) | `debug-mantra`, `management-talk`, `post-mortem`, `scrutinize` |
| [unclecatvn/agent-skills](https://github.com/unclecatvn/agent-skills) | `code-review` |
| [vercel-labs/skills](https://github.com/vercel-labs/skills) | `find-skills` |
| [piruin/odoo-agent-skills](https://github.com/piruin/odoo-agent-skills) | `odoo-16` to `odoo-19`, `odoo-workflow`, `odoo-commit`, `odoo-ship`, `unit-testing-guidelines` |
| [piruin/odox](https://github.com/piruin/odox) | `odox` |

```sh
npx skills add thananon/9arm-skills --skill scrutinize -a claude-code -a codex -g
```

[Context7](https://github.com/upstash/context7) installs its `find-docs` skill and its
documentation-lookup rule with its own setup command:

```sh
npx ctx7 setup --cli --claude --codex
```

## Rules

Each file in [`rules/`](rules) is a standalone instruction. A profile in [`profiles/`](profiles)
lists the rules to load, one name per line. Copy [`profiles/piruin.txt`](profiles/piruin.txt)
to `profiles/<you>.txt` and remove what you do not want.

The installer writes the profile into both agents' global instructions:

- **Claude Code**: `~/.claude/CLAUDE.md` gets one `@import` per rule pointing into the clone,
  so a `git pull` updates the rules without reinstalling.
- **Codex**: `~/.codex/AGENTS.md` gets a copy of the rules, because Codex has no imports.
  Rerun the installer after a `git pull`.

The installer only replaces the block between `<!-- agent-dotfiles:start -->` and
`<!-- agent-dotfiles:end -->` and keeps the rest of each file, such as the block
`npx ctx7 setup` adds. On the first run it appends the block, so remove any older copies of the
same rules from those files by hand.

```powershell
git clone https://github.com/piruin/agent-dotfiles $HOME\agent-dotfiles
& $HOME\agent-dotfiles\install.ps1 -Profile piruin
```

```sh
git clone https://github.com/piruin/agent-dotfiles ~/agent-dotfiles
~/agent-dotfiles/install.sh piruin
```

## Hooks: git-guards

| Hook | When | What it does |
| --- | --- | --- |
| [`git-behind-check.sh`](plugins/git-guards/scripts/git-behind-check.sh) | Session start | Fetches and rebases the current branch when it is behind its upstream; never blocks the session |
| [`pre-push-check.sh`](plugins/git-guards/scripts/pre-push-check.sh) | Before `git push` | Runs the repository's pre-commit hooks on the files the push adds; blocks on failure |
| [`pre-pr-scrutinize-check.sh`](plugins/git-guards/scripts/pre-pr-scrutinize-check.sh) | Before `gh pr create` | Blocks until HEAD has been reviewed with `/scrutinize` |

Requirements: `sh` and `git` on `PATH` (Git for Windows provides both), `pre-commit` for the push
check, and the [`scrutinize`](https://github.com/thananon/9arm-skills) skill for the PR check.

Claude Code:

```text
/plugin marketplace add piruin/agent-dotfiles
/plugin install git-guards@agent-dotfiles
```

Codex: the installer writes [`codex/hooks.json`](codex/hooks.json) to `~/.codex/hooks.json` when
that file does not exist yet. Otherwise merge it in by hand.

## Syncing my machines

First time on a machine:

```powershell
git clone https://github.com/piruin/agent-dotfiles $HOME\Workspace\piruin\agent-dotfiles
npx skills add piruin/agent-dotfiles --skill '*' -a claude-code -a codex -g -y
& $HOME\Workspace\piruin\agent-dotfiles\install.ps1 -Profile piruin
```

Then install the skills from other authors listed above and the `git-guards` plugin.

After pushing a change from any machine, on the others:

```powershell
git -C $HOME\Workspace\piruin\agent-dotfiles pull
npx skills update -g -y
& $HOME\Workspace\piruin\agent-dotfiles\install.ps1 -Profile piruin
```

## Contributing

`pre-commit install` once after cloning. The hooks format Markdown with
[markdownlint-cli2](https://github.com/DavidAnson/markdownlint-cli2) and check links with
[lychee](https://github.com/lycheeverse/lychee). CI runs the same hooks on every push and pull
request, and weekly to catch links that broke without a commit.

## Credits

[`stay-on-track`](skills/stay-on-track/SKILL.md) is adapted from `qwenchance` in
[thananon/9arm-skills](https://github.com/thananon/9arm-skills).

## License

[MIT](LICENSE)
