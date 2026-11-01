#!/usr/bin/env bash
# Local / no-PR coverage denominator: every file the change actually touched.
# The primary, faithful signal is what Claude edited via tool use (Edit / Write /
# NotebookEdit) across the contributing sessions — the record of what the agent
# changed — unioned with the working-tree diff as a safety net. Prints one
# repo-relative path per line; pipe into ast-checklist.ts. Never hard-fails: if
# jq or a transcript is missing, it degrades to the git working tree.
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"

# 1. Files Claude edited via tool use, across every contributing session.
#    contributing-sessions.sh prints one transcript path per line.
tool_edits() {
  command -v jq >/dev/null 2>&1 || return 0
  bash "$here/contributing-sessions.sh" 2>/dev/null | while read -r transcript; do
    [ -f "$transcript" ] || continue
    jq -rc 'select(.type=="assistant") | .message.content[]?
      | select(.type=="tool_use" and (.name=="Edit" or .name=="Write" or .name=="NotebookEdit"))
      | (.input.file_path // .input.notebook_path // empty)' "$transcript" 2>/dev/null
  done
}

# 2. Working-tree changes (unstaged + staged), as a safety net.
git_changes() {
  git -C "$root" diff --name-only --diff-filter=ACMR HEAD 2>/dev/null
  git -C "$root" diff --name-only --diff-filter=ACMR --staged 2>/dev/null
}

{
  tool_edits
  # git paths are repo-relative; make them absolute so both streams normalize the same way.
  git_changes | while read -r rel; do [ -n "$rel" ] && echo "$root/$rel"; done
} | while read -r path; do
  [ -n "$path" ] || continue
  case "$path" in
    "$root"/*) echo "${path#"$root"/}" ;;  # relativize paths inside the repo
    *) echo "$path" ;;                       # outside the repo (another worktree) — keep absolute
  esac
done | sort -u

exit 0
