---
name: ship-ticket
description: Pick up a Linear ticket, implement it, run the three-phase review, open a PR, babysit it to merge, and update Linear. Use when starting work on a ticket, when given a Linear URL or ID, or when asked to "ship", "work", or "pick up" a ticket.
argument-hint: <linear-url-or-ticket-id>
allowed-tools: "*"
---

# Ship a ticket

End-to-end loop: Linear ticket in, merged PR + Done status out. One ticket per session, always. Parallel batch shipping has failed repeatedly (stalls, wrong-repo PRs, board drift); never orchestrate multiple tickets from one session.

**Unattended does not mean unreviewed.** If the human says to work through the night, work past blockers, or "no more questions," that authorizes making judgment calls on implementation details alone. It never authorizes skipping steps 10-13. State your plan back before going heads-down; if that plan omits review, mark-ready, or babysitting, it is wrong.

## Tools to lean on proactively

- **context7**: always pull current docs before writing code against any library or framework surface, even "well-known" ones. Modern stacks are full of post-cutoff changes; the project's CLAUDE.md usually lists the specific version landmines.
- **TypeScript LSP**: use diagnostics/references for every rename and interface change instead of grep-and-hope.
- **Grep MCP** (`searchGitHub`): find real OSS implementations when choosing an approach. Literal code tokens, never concepts.
- **Skills**: `/review-changes` is the review pipeline (requirements audit → deterministic per-file audit → persona team). For seeing the product, use the project's own run/QA skill when it has one; for web products that means the `mcp__claude-in-chrome__*` tools — never a Playwright MCP plugin, even if it is enabled and easier to find via ToolSearch; claude-in-chrome is the rule, not a suggestion.

## 0. Pull the ticket

The human gives a Linear URL or ticket ID ($ARGUMENTS). Fetch it via the Linear MCP get_issue tool with relations included, so you get `blockedBy` and the `gitBranchName` Linear pre-assigned. If no ticket was provided, ask which one.

## 1. Pickup checks (stop early, loudly)

- **blockedBy must be Done.** An open blocker means stop and tell the human which ticket blocks.
- **AC must be implementable.** No acceptance criteria, or AC that require product decisions, means comment on the ticket asking for refinement and stop.
- **Size check.** Autonomous pickup is for small, well-scoped tickets. If the ticket smells like multi-day architecture work, tell the human it needs an interactive session.
- Post a short machine-authored comment on the ticket: what you are starting, from which session.

## 2. Read the ticket fully

- **Acceptance criteria are the contract.** No scope beyond them. "Functional not perfect": ship the AC, capture improvements as new tickets.
- **Adjacent drift** (stale deps, dead imports) gets flagged in the PR body, never silently fixed.
- **`gitBranchName`**: use Linear's pre-assigned branch name verbatim so the Linear/GitHub integration links the PR.

## 3. Plan when non-trivial

Anything beyond a config flip: enter plan mode, explore, write the plan, get approval via ExitPlanMode. Product-level questions go to the human; engineering decisions are yours, tie-broken by fewer moving parts.

## 4. Worktree, never a branch on the main checkout; the task list must include review

`EnterWorktree` with Linear's `gitBranchName` verbatim. All work happens inside the worktree. If you need the app running, follow the project's own run instructions (CLAUDE.md or its run/dev-loop skill) on a port derived from the ticket number — never start a server on a port that is already serving one, and prefer a strict-port flag over silent auto-increment when the dev server has one.

When you create the task list for this run, it must include one task per remaining step (review, ready-for-review, babysit, after-merge), not just implementation and PR-open. A task list that ends at "open draft PR" is an incomplete reading of this skill.

## 5. Implement strictly to the AC

Follow CLAUDE.md and the rule files in .claude/rules/. Direct edits, no abstraction-for-future-use, library over hand-rolled.

## 6. QA your changes

Run the app and exhaustively QA the change against the acceptance criteria — drive every AC, not just the happy path. Use the project's run/QA skill when it has one; `/browse` for web products; the simulator tooling for mobile.

## 7. Verify before committing

Run the project's pre-commit check — a `verify` script when one exists, else whichever of typecheck / lint / test / build the project defines.

Plus any AC-specific check. If an AC check cannot run in this environment, say so explicitly in the PR test plan. Never claim a check you did not run.

## 8. Granular commits with session ID

Every commit body carries the session ID (`echo $CLAUDE_CODE_SESSION_ID`). Subjects and bullets are a changelog of WHAT changed, never why; the why lives in the ticket and PR body.

```bash
git add <explicit-file-list>   # NEVER git add -A
git commit -m "$(cat <<'EOF'
<type>: <TICKET-ID> <imperative summary>

- <what changed>
- <what changed>

Claude Code session: <session-id>

Co-Authored-By: Claude <noreply@anthropic.com>
EOF
)"
```

One commit per logical unit. A human reading `git log` should reconstruct the diff from the bullets.

## 9. Push and open a DRAFT PR immediately

Linear does NOT move the ticket to In Progress on branch push; opening a PR does. So push and open a draft PR as soon as the first meaningful commit exists:

```bash
git remote -v   # exactly one remote, pointing at this project's own repo; a stale extra remote routes the PR to the wrong repo — remove it or pass --repo
git push -u origin <branch>
gh pr create --draft --title "<TICKET-ID>: <imperative summary>" --body "..."
```

## 10. Review — `/review-changes`

Invoke `/review-changes` via the Skill tool — an actual invocation, not a paraphrase of its steps. It runs the loop: **Phase 0** requirements audit (the `requirements-auditor` reconstructs what you asked for vs what the models decided, flagging dropped requirements and silent substitutions), **Phase 1** the deterministic per-file audit (the project's verify + the AST checklist + a cheap fan-out), and **Phase 2** the persona review team on the diff — the author never reviews their own work.

Apply findings in this session with new commits (same session-ID format). The PR does not leave draft until the review verdict is `APPROVE` — no un-ratified Phase-0 deviation, green Phase-1, no unresolved must-fix.

## 11. Ready the PR

Mark ready for review with the full body:

```
## Summary
- <dense bullets per concern>

Linear: [<TICKET-ID>](<ticket-url>)
Fixes <TICKET-ID>

## Test plan
- [x] <project verify command> — green
- [x] <automated AC checks run>
- [ ] <manual step for the human, if any>

## Deviations from the ticket text
- <or "none">

## Out of scope (flagged for follow-up)
- <adjacent drift noticed, with suggested ticket>
```

`Fixes <TICKET-ID>` makes Linear flip to Done on merge. Set Linear status to In Review. If UI changed, attach before/after screenshots from your QA run as a PR comment.

## 12. Babysit to merge

Hand off to `/autofix-pr` if available (cloud babysitter for CI failures and review comments); if the project has its own babysit script, run it as the local fallback loop, else poll `gh pr checks` and the review threads yourself. Address human review comments with the remediation protocol: fix the instance, sweep the whole PR for the same violation with a haiku agent per file, reply per-thread with the fixing commit SHA, one "Addressed the review" summary, and a "judgment calls (happy to flip any)" section. Merging is the human's; never merge.

## 13. After merge

Confirm via `gh pr view --json state`. Linear flips to Done via the `Fixes` reference; verify, and set it manually if the automation missed.

## Things that have bitten previous sessions

- **Stale remotes route PRs to the wrong repo.** Check `git remote -v` before `gh pr create`.
- **`git add -A` sweeps local agent state into commits.** Explicit paths only.
- **Forgetting the session ID** breaks the code-to-reasoning trace. If a commit slipped without it, include both IDs in the next commit body.
- **Marking Done before merge.** Done means on main. In Review while the PR is open.
- **A second dev server on a busy port** corrupts the human's running session. Check the port first and use a strict-port flag when the server has one.
- **Repeating a failed remedy.** If a fix did not work, the diagnosis is wrong; investigate the root cause instead of re-running the ritual.
- **A "go to bed, work past it" message is not license to drop the review pipeline.** An overnight session once built a task list that stopped at "open draft PR" and never ran `/review-changes`. Re-state the full remaining step list before going unattended.
- **A worktree's node_modules is a symlink into the main checkout's, shared with any other running session.** Never run plain `pnpm add` or `pnpm install` there; use `pnpm install --lockfile-only` for dependency-file-only changes.
