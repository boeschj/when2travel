#!/bin/bash
# PreToolUse(Bash) hook — appends a "Claude Code session: <id>" trailer to
# `git commit` commands so every agent commit is traceable to its session.
#
# Injects by APPENDING a `-m` paragraph rather than editing the message text,
# which is robust across message forms (-m "x", -m "$(cat <<EOF ...)", multi -m).
# Skips: non-commit commands, editor / -F / -C commits (no inline message),
# and anything already carrying the trailer.
set -uo pipefail

input=$(cat)
command=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
session=$(printf '%s' "$input" | jq -r '.session_id // empty')

# Only git commits, only when we know the session id.
case "$command" in
  *"git commit"*) ;;
  *) exit 0 ;;
esac
[ -z "$session" ] && exit 0

# Require an inline message flag to append to; leave editor / -F / -C commits alone.
printf '%s' "$command" | grep -Eq -- '(^| )(-m|--message)([ ="])' || exit 0

# Already tagged -> nothing to do.
printf '%s' "$command" | grep -q 'Claude Code session:' && exit 0

new_command="$command -m 'Claude Code session: $session'"

jq -n \
  --argjson tool_input "$(printf '%s' "$input" | jq '.tool_input')" \
  --arg cmd "$new_command" \
  '{
     hookSpecificOutput: {
       hookEventName: "PreToolUse",
       permissionDecision: "allow",
       updatedInput: ($tool_input + { command: $cmd })
     }
   }'
exit 0
