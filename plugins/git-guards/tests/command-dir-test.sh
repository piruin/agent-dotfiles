#!/bin/sh
# Pipes hook inputs into the PreToolUse hooks and checks which repository they check, or that
# they block a command whose directory change cannot be resolved. Run: sh <this file>
scripts=$(cd "$(dirname "$0")/../scripts" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/nonrepo" "$tmp/my repo/sub" "$tmp/plain"
for r in "my repo" plain; do
  git -C "$tmp/$r" init -q && git -C "$tmp/$r" -c user.name=t -c user.email=t@t commit -q --allow-empty -m x
done
spaced="$tmp/my repo"
plain="$tmp/plain"
push='git push'
failures=0

json_string() { # stdin -> JSON string body: escape backslashes and quotes, newlines as \n
  sed 's/\\/\\\\/g; s/"/\\"/g' | awk 'NR > 1 { printf "\\n" } { printf "%s", $0 }'
}

path_without_pre_commit() {
  printf '%s' "$PATH" | tr ':' '\n' | while IFS= read -r dir; do
    [ -e "$dir/pre-commit" ] || [ -e "$dir/pre-commit.exe" ] || printf '%s:' "$dir"
  done | sed 's/:$//'
}

# $1 hook, $2 expected (checks:<repo dir>|blocks|separate|uninstalled|passes), $3 command, $4 optional cwd
expect() {
  command_json=$(printf '%s' "$3" | json_string)
  cwd_json=
  [ -n "$4" ] && cwd_json=", \"cwd\": \"$(printf '%s' "$4" | json_string)\""
  output=$(cd "$tmp/nonrepo" &&
    printf '{"tool_input": {"command": "%s", "description": "x"}%s}' "$command_json" "$cwd_json" |
    sh "$scripts/$1" 2>&1)
  code=$?
  case $2 in
    checks:*) case $output in *"HEAD ($(git -C "${2#checks:}" rev-parse HEAD))"*) ok=1 ;; *) ok= ;; esac ;;
    blocks) case $code$output in 2*"cannot resolve the directory"*) ok=1 ;; *) ok= ;; esac ;;
    separate) case $code$output in 2*"as a separate command"*) ok=1 ;; *) ok= ;; esac ;;
    uninstalled) case $code$output in 2*"pre-commit is not on PATH"*) ok=1 ;; *) ok= ;; esac ;;
    passes) [ "$code" = 0 ] && ok=1 || ok= ;;
  esac
  [ -n "$ok" ] && return
  printf 'FAIL %s, expected %s: %s\n  -> exit %s: %s\n' "$1" "$2" "$3" "$code" "$output"
  failures=$((failures + 1))
}

expect pre-push-review-check.sh "checks:$plain" "cd $plain && $push"
expect pre-push-review-check.sh "checks:$plain" "cd $plain; $push"
expect pre-push-review-check.sh "checks:$spaced" "cd \"$spaced\" && $push"
expect pre-push-review-check.sh "checks:$spaced" "cd '$spaced' && $push"
expect pre-push-review-check.sh "checks:$spaced" "  cd   \"$spaced\" && $push"
expect pre-push-review-check.sh "checks:$plain" "cd $plain
git add . && $push"
expect pre-push-review-check.sh "checks:$spaced" "Set-Location \"$spaced\"; $push"
expect pre-push-review-check.sh "checks:$plain" "pushd $plain && $push"
expect pre-push-review-check.sh "checks:$plain" "$push" "$plain"
expect pre-push-review-check.sh "checks:$spaced" "cd sub && $push" "$spaced"
expect pre-push-review-check.sh "checks:$spaced" "cd .. && $push" "$spaced/sub"
if command -v cygpath >/dev/null 2>&1; then
  expect pre-push-review-check.sh "checks:$spaced" "cd \"$(cygpath -w "$spaced")\" && $push"
  expect pre-push-review-check.sh "checks:$plain" "cd $(cygpath -w "$plain"); $push"
fi

for change in 'cd ~' 'cd $HOME/x' 'cd -- /tmp' 'cd -' "cd /d $plain" 'cd ""' "cd $tmp/missing" \
  "Set-Location -Path $plain" 'cd'; do
  expect pre-push-review-check.sh blocks "$change && $push"
  expect pre-push-check.sh blocks "$change && $push"
done

expect pre-push-review-check.sh passes "$push origin x"
expect pre-push-review-check.sh passes "cdk deploy && $push"
expect pre-push-check.sh passes "$push origin x"
expect pre-push-check.sh passes "cd $plain && $push"

original_path=$PATH
PATH=$(path_without_pre_commit)
expect pre-push-check.sh passes "cd $plain && $push"
touch "$plain/.pre-commit-config.yaml"
expect pre-push-check.sh uninstalled "cd $plain && $push"
rm "$plain/.pre-commit-config.yaml"
PATH=$original_path

expect pre-push-review-check.sh passes "cd $plain && gh pr create"
reviewed="$plain/.git/reviewed/$(git -C "$plain" rev-parse HEAD)"
mkdir -p "${reviewed%/*}" && touch "$reviewed"
expect pre-push-review-check.sh passes "cd $plain && $push"
expect pre-push-review-check.sh separate "cd $plain && git commit -am x && $push"
git -C "$plain" -c user.name=t -c user.email=t@t commit -q --allow-empty -m fix
expect pre-push-review-check.sh "checks:$plain" "cd $plain && $push"
git -C "$plain" update-ref refs/remotes/origin/main HEAD
expect pre-push-review-check.sh passes "cd $plain && $push origin --delete merged-branch"
expect pre-push-review-check.sh separate "cd $plain && git switch -c f && git commit -m x && $push -u origin f"
expect pre-push-review-check.sh separate "cd $plain; git commit -m x; if (\$?) { $push }"
expect pre-push-review-check.sh separate "cd $plain
git commit -m x
$push"
expect pre-push-review-check.sh passes "cd $plain && git commit -m 'explain the git push hook'"

[ "$failures" = 0 ] && echo "All hook directory tests passed." && exit 0
echo "$failures hook directory test(s) failed."
exit 1
