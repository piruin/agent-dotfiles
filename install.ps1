<#
Installs the rules listed in profiles/<Profile>.txt for Claude Code and Codex, the Codex
allow rule for pair-programming, and the Codex hooks when ~/.codex/hooks.json does not exist yet.
Skills are installed separately with `npx skills`; see README.md.
#>
param([Parameter(Mandatory)][string]$Profile)
$ErrorActionPreference = 'Stop'

$repo = $PSScriptRoot.Replace('\', '/')
$profileFile = Join-Path $PSScriptRoot "profiles/$Profile.txt"
if (-not (Test-Path $profileFile)) { throw "Profile not found: $profileFile" }

$rules = Get-Content $profileFile | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') }
foreach ($rule in $rules) {
    if (-not (Test-Path "$repo/rules/$rule.md")) { throw "Rule '$rule' in $profileFile has no rules/$rule.md" }
}

$utf8 = New-Object System.Text.UTF8Encoding $false
$blockStart = '<!-- agent-dotfiles:start -->'
$blockEnd = '<!-- agent-dotfiles:end -->'

# Other tools (for example `npx ctx7 setup`) add their own blocks to the same files,
# so only the agent-dotfiles block is replaced and the rest of the file is kept.
function Set-ManagedBlock([string]$path, [string]$body) {
    New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
    $block = "$blockStart`n<!-- Written by agent-dotfiles/install.ps1 -Profile $Profile. Edit the repo, not this block. -->`n$body`n$blockEnd"
    $existing = if (Test-Path $path) { [IO.File]::ReadAllText($path) } else { '' }
    $pattern = [regex]::Escape($blockStart) + '[\s\S]*?' + [regex]::Escape($blockEnd)
    if ([regex]::IsMatch($existing, $pattern)) {
        $content = [regex]::Replace($existing, $pattern, { param($m) $block })
    } else {
        $content = ($existing.TrimEnd() + "`n`n" + $block).TrimStart()
        if ($existing) { Write-Host "Appended to $path. Remove any old copies of these rules outside the agent-dotfiles block." }
    }
    [IO.File]::WriteAllText($path, $content.TrimEnd() + "`n", $utf8)
    Write-Host "Updated $path"
}

# Claude resolves @imports at load time, so `git pull` updates its rules without reinstalling.
Set-ManagedBlock "$HOME/.claude/CLAUDE.md" (($rules | ForEach-Object { "@$repo/rules/$_.md" }) -join "`n")

# Codex has no @import, so the rules are copied in; rerun this script after `git pull`.
Set-ManagedBlock "$HOME/.codex/AGENTS.md" (($rules | ForEach-Object { [IO.File]::ReadAllText("$repo/rules/$_.md").TrimEnd() }) -join "`n`n")

$codexHooks = "$HOME/.codex/hooks.json"
if (Test-Path $codexHooks) {
    Write-Host "Skipped $codexHooks (already exists). Merge codex/hooks.json into it by hand if you want the git guards."
} else {
    # Codex runs Windows hook commands through cmd.exe, where Git's sh is not on PATH.
    $git = (Get-Command git -ErrorAction Stop).Source
    $sh = Join-Path (Split-Path (Split-Path $git)) 'bin/sh.exe'
    if (-not (Test-Path $sh)) { throw "Git for Windows sh.exe not found at $sh" }
    $hooks = [IO.File]::ReadAllText("$repo/codex/hooks.json").
        Replace('{{SH}}', '\"' + $sh.Replace('\', '/') + '\"').
        Replace('{{SCRIPTS}}', "$repo/plugins/git-guards/scripts")
    [IO.File]::WriteAllText($codexHooks, $hooks, $utf8)
    Write-Host "Wrote $codexHooks"
}

# Codex may call the script with either slash, and Starlark strings escape backslashes.
$pairScript = "$HOME/.agents/skills/pair-programming/scripts/pair.mjs".Replace('\', '/')
$pairRules = "$HOME/.codex/rules/pair-programming.rules"
New-Item -ItemType Directory -Force (Split-Path $pairRules) | Out-Null
$rulesText = [IO.File]::ReadAllText("$repo/skills/pair-programming/codex.rules").
    Replace('{{SCRIPT_BACKSLASH}}', $pairScript.Replace('/', '\\')).
    Replace('{{SCRIPT}}', $pairScript)
[IO.File]::WriteAllText($pairRules, $rulesText, $utf8)
Write-Host "Wrote $pairRules"
