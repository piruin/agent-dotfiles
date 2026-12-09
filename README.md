![agent-dotfiles: one setup for every coding agent. Portable skills, rules and hooks for Claude Code and Codex.](assets/banner.svg)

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
| [`lgtm`](skills/lgtm/SKILL.md) | `/lgtm`: merges your own reviewed PR, tidies up its linked issues, cleans up the branch and worktree |
| [`rubber-stamp`](skills/rubber-stamp/SKILL.md) | Quick review for non-critical or already-reviewed work: reviews, approves and merges other people's pull requests, one or a batch, in dependency order |
| [`fresh-review`](plugins/git-guards/skills/fresh-review/SKILL.md) | Hands a change to a fresh subagent with no conversation context for an independent review; bundled with the `git-guards` plugin |

Install one, several or all of them, for one or both agents:

```sh
npx skills add piruin/agent-dotfiles --skill lgtm -a claude-code -a codex -g
npx skills add piruin/agent-dotfiles --skill '*' -a claude-code -a codex -g
```

### Skills from other authors

Skills I use without changes are not copied here. Install them from the original repository:

| Source | Skills |
| --- | --- |
| [unclecatvn/agent-skills](https://github.com/unclecatvn/agent-skills) | `code-review` |
| [piruin/odoo-agent-skills](https://github.com/piruin/odoo-agent-skills) | `odoo-16` to `odoo-19`, `odoo-workflow`, `odoo-commit`, `odoo-ship` |
| [piruin/odox](https://github.com/piruin/odox) | `odox` |

```sh
npx skills add unclecatvn/agent-skills --skill code-review -a claude-code -a codex -g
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
| [`session-start-sync.sh`](plugins/git-guards/scripts/session-start-sync.sh) | Session start | Fetches and rebases the current branch when it is behind its upstream; never blocks the session |
| [`pre-push-check.sh`](plugins/git-guards/scripts/pre-push-check.sh) | Before `git push` | Runs the repository's pre-commit hooks on the files the push adds; blocks on failure |
| [`pre-pr-review-check.sh`](plugins/git-guards/scripts/pre-pr-review-check.sh) | Before `gh pr create` | Blocks until HEAD has been reviewed with the bundled `fresh-review` skill |

Requirements: `sh` and `git` on `PATH` (Git for Windows provides both), and `pre-commit` for the
push check. The plugin ships the `fresh-review` skill the PR check needs, so nothing else has to be
installed.

Claude Code:

```text
/plugin marketplace add piruin/agent-dotfiles
/plugin install git-guards@agent-dotfiles
```

Codex: the installer writes [`codex/hooks.json`](codex/hooks.json) to `~/.codex/hooks.json` when
that file does not exist yet. Otherwise merge it in by hand. On Windows, Codex runs hooks
through `cmd.exe`, so `install.ps1` points them at Git for Windows' `sh.exe`. Codex runs new or
changed hooks only after you trust them: open `/hooks` in Codex and approve them. Install the skill the PR check needs
with `npx skills add piruin/agent-dotfiles --skill fresh-review -a codex -g`.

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

`fresh-review` is inspired by `scrutinize` in
[thananon/9arm-skills](https://github.com/thananon/9arm-skills), rewritten to always run the
review in a fresh subagent.

## License

[MIT](LICENSE)
