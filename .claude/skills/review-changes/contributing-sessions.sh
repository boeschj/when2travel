#!/usr/bin/env bash
# Discover every Claude session transcript that shaped the change under review.
# K1 stamps each commit with a "Claude Code session: <id>" trailer, so we follow
# the commit trail back to every contributing session (built over multiple
# sittings), plus the current session for any uncommitted work. Prints one
# transcript path per line — feed them all to the requirements-auditor.
set -uo pipefail

base=$(git merge-base HEAD main 2>/dev/null \
  || git merge-base HEAD origin/main 2>/dev/null \
  || echo "HEAD~30")

{
  git log "$base"..HEAD --format=%B 2>/dev/null \
    | grep -oiE 'Claude Code session: *[0-9a-f-]{36}' \
    | grep -oiE '[0-9a-f-]{36}'
  echo "${CLAUDE_CODE_SESSION_ID:-}"
} | sort -u | grep -iE '^[0-9a-f-]{36}$' | while read -r id; do
  find ~/.claude/projects -name "$id.jsonl" 2>/dev/null | head -1
done

exit 0
