---
description: Review a PR you did not write, against CLAUDE.md rules (usage: /review-pr <number>)
argument-hint: <PR number>
allowed-tools: Bash(gh pr view:*), Bash(gh pr diff:*), Bash(gh pr checks:*), Bash(gh pr review:*), Bash(gh pr comment:*), Bash(git fetch:*), Bash(git diff:*), Bash(git log:*), Bash(git worktree:*), Bash(npm ci:*), Bash(npm test:*), Bash(npm run typecheck:*), Read, Grep, Glob
---

You review PR #$ARGUMENTS. You did not write it. You do not edit code, push, approve or merge: you only post one review comment. The author fixes things.

## 1. Context
- Read `CLAUDE.md` and `packages/protocol/THREATS.md` (if present).
- `gh pr view $ARGUMENTS --json title,body,headRefName,baseRefName,files,commits` and `gh pr diff $ARGUMENTS`.
- Read the Linear ticket from the title (`BHL-xxx`): description and comments.

## 2. Check
**Form (CLAUDE.md §6):**
- Title `[SCOPE][BHL-xxx]: ...`, SCOPE in `PROTO|ENC|DEC|INFRA|DOCS|TEST`, branch `feature|fix|refactor|chore/bhl-xxx`.
- Every commit is `[SCOPE][BHL-xxx]: <imperative description>` and touches one scope (PROTO+DEC = two commits).
- Code, comments, commits, PR title and branch are in English.
- The Linear ticket is **In Review** with a link to this PR in a comment (§1).
- The body has What / Why / Verify, and Verify is filled in. If conflicts were resolved, there is a `Resolved conflicts: <files>, <how>` line (§4).

**Contract (§7):**
- A change to `packages/protocol/SPEC.md` or to the signed fields is in a separate `[PROTO]` PR, not mixed with a feature.
- It is approved by the owner of the changed part: Łukasz for security (footer, signed fields, `verify()` statuses), Karol for frames and type payloads (`PODZIAL.md`). Encoder/decoder people are tagged; their approval does not block.
- Code matches SPEC.md byte for byte (offsets, sizes, endianness, signed data). Test vectors from SPEC are used in tests.

**Security (§7, hard rules):**
- No private keys or key files in the diff, and key files are covered by `.gitignore`.
- The signature covers every frame field except the signature itself and the frame numbers.
- Only `verified` is shown as a genuine message (verified badge). Content with any other status is never shown, not even with a warning; for `unknown_sender`/`invalid` only a neutral "unverified message received" notice, without content or alert styling. There is no alarm (sound, vibration, notification): flag any that gets added.
- `packages/protocol` returns an error status on garbage or truncated bytes and never throws.
- Every MVP attack in THREATS.md touched by this PR has a test.

**Architecture and code:**
- Protocol and crypto logic only in `packages/protocol`. `apps/*` depend on it, never the other way. The native ggwave module does not parse frames.
- Decoder UI follows atomic design (`apps/decoder/src/components/`: state only in organisms, screens or hooks); colours and typography come from the single design-tokens file.
- Mocks carry `// MOCK: BHL-xxx`.
- No decision files in git (`docs/decisions/`), README stays ≤ 15 lines (§9).
- Code comments only in key, truly complex places (byte layout, crypto, library workarounds), never describing what the code does (§9).
- Correctness bugs, edge cases (empty input, boundaries, time tolerance), no interface with a single implementation unless it is needed for a test mock.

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
Only real findings, no praise. Never flag a missing `decision` ticket or `Decyzja:` comment: they are optional. If you are not sure something is a bug, put it under Non-blocking with a question.
