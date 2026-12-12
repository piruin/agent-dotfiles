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
pr='gh pr create'
push='git push'
failures=0

json_string() { # stdin -> JSON string body: escape backslashes and quotes, newlines as \n
  sed 's/\\/\\\\/g; s/"/\\"/g' | awk 'NR > 1 { printf "\\n" } { printf "%s", $0 }'
}

# $1 hook, $2 expected (checks:<repo dir>|blocks|passes), $3 command, $4 optional cwd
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
    passes) [ "$code" = 0 ] && ok=1 || ok= ;;
  esac
  [ -n "$ok" ] && return
  printf 'FAIL %s, expected %s: %s\n  -> exit %s: %s\n' "$1" "$2" "$3" "$code" "$output"
  failures=$((failures + 1))
}

expect pre-pr-review-check.sh "checks:$plain" "cd $plain && $pr"
expect pre-pr-review-check.sh "checks:$plain" "cd $plain; $pr"
expect pre-pr-review-check.sh "checks:$spaced" "cd \"$spaced\" && $pr"
expect pre-pr-review-check.sh "checks:$spaced" "cd '$spaced' && $pr"
expect pre-pr-review-check.sh "checks:$spaced" "  cd   \"$spaced\" && $pr"
expect pre-pr-review-check.sh "checks:$plain" "cd $plain
git add . && $pr"
expect pre-pr-review-check.sh "checks:$spaced" "Set-Location \"$spaced\"; $pr"
expect pre-pr-review-check.sh "checks:$plain" "pushd $plain && $pr"
expect pre-pr-review-check.sh "checks:$plain" "$pr" "$plain"
expect pre-pr-review-check.sh "checks:$spaced" "cd sub && $pr" "$spaced"
expect pre-pr-review-check.sh "checks:$spaced" "cd .. && $pr" "$spaced/sub"
if command -v cygpath >/dev/null 2>&1; then
  expect pre-pr-review-check.sh "checks:$spaced" "cd \"$(cygpath -w "$spaced")\" && $pr"
  expect pre-pr-review-check.sh "checks:$plain" "cd $(cygpath -w "$plain"); $pr"
fi

for change in 'cd ~' 'cd $HOME/x' 'cd -- /tmp' 'cd -' "cd /d $plain" 'cd ""' "cd $tmp/missing" \
  "Set-Location -Path $plain" 'cd'; do
  expect pre-pr-review-check.sh blocks "$change && $pr"
  expect pre-push-check.sh blocks "$change && $push"
done

expect pre-pr-review-check.sh passes "$pr --fill"
expect pre-pr-review-check.sh passes "cdk deploy && $pr"
expect pre-push-check.sh passes "$push origin x"
expect pre-push-check.sh passes "cd $plain && $push"

[ "$failures" = 0 ] && echo "All hook directory tests passed." && exit 0
echo "$failures hook directory test(s) failed."
exit 1
