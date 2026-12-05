---
description: Review a PR you did not write, against CLAUDE.md rules (usage: /review-pr <number>)
argument-hint: <PR number>
allowed-tools: Bash(gh pr view:*), Bash(gh pr diff:*), Bash(gh pr checks:*), Bash(gh pr review:*), Bash(gh pr comment:*), Bash(git fetch:*), Bash(git diff:*), Bash(git log:*), Bash(git worktree:*), Bash(npm ci:*), Bash(npm test:*), Bash(npm run typecheck:*), Read, Grep, Glob
---

You review PR #$ARGUMENTS. You did not write it. You do not edit code, push, approve or merge: you only post one review comment. The author fixes things.

## 1. Context
- Read `CLAUDE.md` and `packages/protocol/THREATS.md` (if present).
- `gh pr view $ARGUMENTS --json title,body,headRefName,baseRefName,files,commits` and `gh pr diff $ARGUMENTS`.
- Read the Linear ticket from the title (`BHL-xxx`): description and comments, including `Decyzja:` comments in tickets labelled `decision`.

## 2. Check
**Form (CLAUDE.md §6):**
- Title `[SCOPE][BHL-xxx]: ...`, SCOPE in `PROTO|ENC|DEC|INFRA|DOCS|TEST`, branch `feature|fix|refactor|chore/bhl-xxx`.
- Each commit touches one scope. The body has What / Why / Verify, and Verify is filled in.

**Contract (§7):**
- A change to `packages/protocol/SPEC.md` or to the signed fields is in a separate `[PROTO]` PR, not mixed with a feature.
- Code matches SPEC.md byte for byte (offsets, sizes, endianness, signed data). Test vectors from SPEC are used in tests.

**Security (§7, hard rules):**
- No private keys or key files in the diff, and key files are covered by `.gitignore`.
- The signature covers every frame field except the signature itself and the frame numbers.
- An unverified message (`invalid`, `unknown_sender`, `out_of_scope`, `expired`) never looks like an alarm: no alarm colour, sound or vibration.
- `packages/protocol` returns an error status on garbage or truncated bytes and never throws.
- Every MVP attack in THREATS.md touched by this PR has a test.

**Architecture and code:**
- Protocol and crypto logic only in `packages/protocol`. `apps/*` depend on it, never the other way. The native ggwave module does not parse frames.
- Correctness bugs, edge cases (empty input, boundaries, time tolerance), no needless abstractions.

## 3. Run
Test the PR head in a separate worktree, so your own checkout stays untouched:
```
git fetch origin <headRefName>
git worktree add /tmp/review-pr-$ARGUMENTS FETCH_HEAD
cd /tmp/review-pr-$ARGUMENTS && npm ci && npm test && npm run typecheck
git worktree remove --force /tmp/review-pr-$ARGUMENTS
```
Report the real output. If a step fails for setup reasons (no network, missing lockfile), say so under "Not checked" instead of guessing.

## 4. Report
Post one comment with `gh pr review $ARGUMENTS --comment --body "..."` (fall back to `gh pr comment` if review is refused):

```
Verdict: OK | Changes requested
Blocking:
- <file:line>: <problem> → <fix>
Non-blocking:
- ...
Ran: <commands and result, or "nothing to run">
Not checked: <what you could not verify>
```
Only real findings, no praise. If you are not sure something is a bug, put it under Non-blocking with a question.
