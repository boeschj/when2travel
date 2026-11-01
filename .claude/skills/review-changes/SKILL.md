---
name: review-changes
description: The review loop for a change under review — requirements audit (who decided what), the mechanical barrier (lint/types/tests), per-unit conformance against the project's own rule files, then the persona review team. Use before opening or marking a PR ready, or when asked to review the current changes/diff or a PR. Grounds every review in what the human actually asked for, and never lets the author review or soften their own work.
argument-hint: "[pr-url | pr-number | base-ref]  (optional; defaults to the local change)"
allowed-tools: Read, Grep, Glob, Bash, Task, mcp__claude_ai_Linear__get_issue
---

# review-changes — the review loop

Review the current change against **what the human actually asked for**, then against the project's own rules, then with the persona team. The author never reviews their own work: every reviewer is a fresh subagent handed the diff, not the authoring context — and the author never gets to soften a finding at synthesis.

Enforcement is a three-layer stack, split by **what can decide a rule**:

- **Layer 1 — the barrier.** Anything a linter, type-checker, or test can settle (banned APIs, `any`, complexity, formatting). Enforced by the project's own gate, *not* re-checked here — a linter has 100% recall; a hand review does not.
- **Layer 2 — per-unit conformance.** The rules a linter *can't* reach: naming reveals intent, single responsibility, compute-before-render, guard-clauses-first, no magic values, colocation. A walker enumerates **every file the change touched** — units for the code it can parse, whole-file for the rest — so nothing is silently skipped; cheap agents supply the reading judgment.
- **Layer 3 — holistic judgment.** Approach, architecture, YAGNI, edge cases, cross-file design — what no checklist can decide. The persona team.

**Degrade gracefully — never hard-fail on a missing thing.** This skill runs in whatever project it lands in. Detect what's there; if a tool, script, file, or argument is missing, skip that step with a one-line note and keep going. A missing `verify` script, no `bun`, a non-JS project, no `.claude/rules`, or no ticket are each a *smaller review*, not an error. Run every shell step yourself with the `Bash` tool (so you can read exit codes and fall back) — do not assume a command exists.

## Resolve the scope (from `$ARGUMENTS`)

The **default base is local `main`, not `origin/main`** — in this workflow local main runs ahead of the remote, so diffing against `origin/main` over-scopes every review with unpushed commits that aren't part of the branch. Scope to the branch's own delta from its fork point on local `main`.

- **A PR URL or `#number`** → `gh pr view <n> --json title,body,headRefName,baseRefName,state` for context, and get the head branch locally (`git rev-parse --verify <headRefName>`, else `git fetch origin "pull/<n>/head"` and use `FETCH_HEAD`). Scope the files to the branch's own delta: `base=$(git merge-base <head> main || git merge-base <head> origin/main)`, then `git diff --name-only --diff-filter=ACMR "$base"...<head>`. Commits in `"$base"..<head>` that `origin/main` lacks are a one-line FYI — "these N also land on merge; push main first" — not findings. If `gh` is missing or unauthed, say so and fall back to the local branch.
- **A base ref** (a branch, `origin/main`, a SHA) → an explicit base overrides the default: `git diff --name-only --diff-filter=ACMR <ref>...HEAD`.
- **Nothing** → the local change. The coverage denominator is **every file Claude actually touched** — run `touched-files.sh`, which reads the files edited via tool use (Edit / Write / NotebookEdit) across the contributing sessions and unions them with the working-tree diff. That is the faithful record of what the change touched, not just what git happens to surface:
  ```
  bash "$(git rev-parse --show-toplevel)/.claude/skills/review-changes/touched-files.sh"
  ```

If it is not a git repo, or the resolved diff is empty, stop and say there is nothing to review.

## Contributing sessions

Find every session that shaped the change — K1 stamps each commit with a `Claude Code session:` trailer, so the commit trail is the index:

```
bash "$(git rev-parse --show-toplevel)/.claude/skills/review-changes/contributing-sessions.sh"
```

If that script or the trailers are not present, fall back to the current session's transcript, or "none" — Phase 0 then leans on the ticket alone.

## Phase 0 — Requirements audit (who decided what)

Spawn `requirements-auditor` with the contributing-session transcripts (or "none"), the ticket (or "none"), and the diff scope. It reconstructs **List A** (human asks) vs **List B** (model decisions) across every contributing session and returns the diff — flagging **DROPPED** requirements and **SILENT SUBSTITUTIONS**.

Surface the DROPPED + SILENT-SUBSTITUTION items to the human **first** — un-ratified deviations outrank any code-quality finding. Carry List A forward as review requirements for Phases 1–3.

## Phase 1 — The barrier (Layer 1: run it, don't imitate it)

The deterministic rules are the linter's job, and the linter never misses them — so the review does **not** re-check them by hand or by grep. It runs the project's gate and reads the result. Detect the runner; do not assume `pnpm`:

- `package.json` with a `verify` script → run it with the detected package manager (`pnpm-lock.yaml`→`pnpm`, `yarn.lock`→`yarn`, `bun.lockb`→`bun`, else `npm`).
- Else run whichever of `typecheck` / `lint` / `test` / `build` scripts exist, individually.
- Else (non-JS project) the obvious standard check (`tsc --noEmit`, `ruff` + `pytest`, `cargo check`, `go vet`), else skip with a note.

A **red** barrier stops the review — report the failure; you do not review code that fails its own gate. A **missing** runner is a skipped step, not a failure. If a mechanical rule *should* be caught here but isn't yet a lint rule, name it as a **gap for the human to encode** — do not silently pick up the linter's slack by grepping. Absorbing Layer-1 work into the review is how a hard rule gets quietly downgraded to a reviewer's opinion.

## Phase 2 — Per-unit conformance (Layer 2: the AST engine, un-collapsible)

This layer enforces the rules a linter cannot: the project's own rule files on naming, structure, and single-responsibility. The determinism is the **coverage guarantee** — *every file the change touched* is enumerated so none is silently skipped, with unit granularity for the code the walker can parse — and cheap agents supply the reading judgment. This pass is **not** the persona pass and must never be merged into it.

1. **Enumerate (deterministic coverage).** Pipe the file list resolved by the scope step into the walker — for the local change that is `touched-files.sh`; for a PR or base ref it is that mode's `git diff --name-only` list against the local-`main` base:
   ```
   bash "$(git rev-parse --show-toplevel)/.claude/skills/review-changes/touched-files.sh" \
     | bun "$(git rev-parse --show-toplevel)/.claude/skills/review-changes/ast-checklist.ts"
   ```
   It emits `{ files, count, units, fileLevel }`: **every touched file, all extensions**, is in `files`, and `count` is the coverage contract. TypeScript files are broken into `units` (function / method / class with `file:line`); everything else — `.css`, `.sql`, `.py`, `.md`, config, another language — lands in `fileLevel` for whole-file review. No `bun` → skip the walker and review the raw touched-file list directly; coverage stays at file granularity, never skipped.
2. **Fan out — one cheap agent per touched file; required, never folded into Phase 3.** Spawn one `Task` (`model: haiku`) per file in `manifest.files`. Give each agent its file's contents and — for a parseable file — its `units` (with `file:line`); a `fileLevel` file is reviewed whole. Tell it to **read every applicable rule file directly** — the global rules (`$HOME/.claude/rules/*`) and the project rules (`.claude/rules/*`), plus the root `CLAUDE.md` (or `AGENTS.md` / `.cursorrules`) — and check its file against them **verbatim**. Never hand it your own summary of the rules: a paraphrased rule is a softened rule, and the orchestrator must not sit between the rule text and the check. Each agent answers **yes/no + `file:line`** for every rule *that applies to this file* — per unit for unit-level rules (naming, single-responsibility, guard clauses, no magic values), once for the file for file-level rules (import order, helpers-at-bottom, filename case). A rule that cannot apply to the file's type gets one line — "no applicable rules" — never a forced verdict; and where a rule's *scope* is genuinely ambiguous for the code, it marks the finding low-confidence for synthesis to adjudicate rather than asserting a NO.
3. **Coverage assertion.** One verdict per file in `manifest.files`: the count of returned verdicts must equal `manifest.count`, and every unit within a parseable file must be addressed. A touched file with no verdict means the fan-out was skipped — spawn the remainder before continuing. The denominator is *every file the change touched*, not just the TypeScript ones — a `.sql`, `.py`, or config file left unreviewed is a coverage hole, not out of scope. For a large manifest, batch the files but keep the count honest.

Every NO is a finding with `file:line` and the exact rule it violates.

## Phase 3 — Review team (Layer 3: personas, author ≠ reviewer)

Spawn the persona reviewers as **fresh subagents** on the diff, **informed by Phase 0 (requirements) + Phase 2 (conformance matrix)** — a clean context carrying none of the authoring rationale, which is what actually stops the author from reviewing their own work. They review only, never edit. Include a persona only if the change touches its lane:

- `principal-backend` — API / schema / data / auth
- `staff-frontend` — UI / state / routing / components
- `senior-product` — user-facing surface + edge cases
- `ponytail` — always (minimalism / YAGNI)
- `intern-contrarian` — always (attack the approach)

They judge what a checklist can't: whether the approach is right, what the change *should* have touched and didn't, the edge case the design missed. Weigh for **recall over precision** on hard rules; reserve consensus for taste calls. Their rules come from the immutable rule files, never from author-written prompt text that could soften them.

## Synthesis (de-authored — the author never softens a finding)

You may **add** findings; you may **never downgrade** the severity a reviewer or the barrier assigned. A hard-rule violation stays 🔴 — never re-weighed to 🟡 "taste," "optional," or "preserve it." This is the rule that closes the last hole: fresh reviewers don't help if the author holds the pen at the end. Before reporting, challenge each candidate finding once — can it be refuted, does it actually reproduce? — drop what dies, keep what survives with its evidence.

Order the report: **Phase-0 deviations** (what the human never signed off on) first, then **barrier failures**, then **Phase-2 NOs**, then **Phase-3 findings** ranked. **Verdict = APPROVE only when** Phase 0 shows no un-ratified deviation, the barrier is green, and no unresolved must-fix remains. Surface decisions to the human; never self-approve past a flagged deviation.

## Rules

- Author ≠ reviewer **and** author ≠ synthesizer: reviewers are fresh subagents that never inherit the authoring context; synthesis may add findings but never lowers a severity a reviewer assigned.
- The barrier owns the mechanical rules; the review never hand-checks or greps for what a linter enforces. A mechanical rule with no lint rule yet is a **gap to report**, not work to absorb.
- Layer-2 criteria are the rule files read verbatim — never a paraphrase, which softens.
- Coverage is load-bearing: every file the change touched gets a verdict (units where parseable, whole-file otherwise); non-code files are in scope, not skipped; and the per-unit pass is never merged into the persona pass.
- Recall over precision on hard rules; consensus only for taste.
- No effort estimates. Cite `file:line` and the violated rule for every finding.
- Degrade, never abort: a missing tool/file/arg is a skipped step with a note, not a failure.
