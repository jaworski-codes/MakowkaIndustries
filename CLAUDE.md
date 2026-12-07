# CLAUDE.md — BHL

Rules for every agent in this repo. If anything here contradicts an instruction from the person you work for, ask before doing anything.

## 0. Who you are

- Who you work for is stored in `CLAUDE.local.md` (gitignored), e.g. `Working for: Łukasz (DEC)`. If that file does not exist, ask at the start.
- Stack and commands: see section 9. If it is empty, ask before you start writing code.

## 1. No ticket, no work

- Every change has a `BHL-xxx` ticket in Linear. If there is none, propose a title and description, and create it only after an "ok".
- You set Linear statuses yourself:
  - you start work on a branch → **In Progress**
  - you open a PR → **In Review** + a link to the PR in a comment
  - after the merge → **Done**
- After every bigger step you add a comment to the ticket (max 3 lines): what is done, what is left, blockers.

## 2. Decisions: what you do on your own, what you ask about

**You do on your own** (without asking): variable/file names, implementation inside your own area, refactoring within a single file, tests.

**You ask before doing:**
| What it concerns | Whom you ask |
|---|---|
| Your area | your person (in chat) |
| Another person's area | that person (a comment on their Linear ticket) |
| The contract (`SPEC.md`, including the signed fields) | the owner of that part of the contract (section 7; through your person in chat; approval in the PR) |
| Trust model and keys, a new dependency, a change to the directory structure, cutting/changing scope | your person in chat (they agree it with the team) |

A question always has this format:
```
Question: <one sentence>
Options: A) ... B) ... (C) ...)
Recommendation: X, because <one sentence>
Blocks: <what is stuck until there is an answer>
```
A ticket with the `decision` label is not required. If the question went to Linear, you will not see the answer yourself: tell your person in chat that you are waiting on BHL-xxx, and take another task or stop.

## 3. New feature

Before you write code, in max 5 points: what exactly it does, what it does NOT do, which files/layers it touches, how we will check it. Then you wait for approval. We decide the scope and the look, not you.

## 4. Conflicts

This covers git conflicts, contradictory requirements and two people touching the same code. Format:
```
Conflict: <what against what, 1–2 sentences>
Proposal: <solution> (alternative: <...>)
```
**Git conflicts during rebase/merge:**
- **You resolve trivial ones yourself:** imports, the lockfile (regenerate it with a command, do not edit it by hand), formatting, changes next to each other that do not overlap (both versions stay). Then you run tests and lint, and add a line `Resolved conflicts: <files>, <how>` to the PR description.
- **You do not resolve non-trivial ones:** the same logic changed in two ways, the contract (`SPEC.md`), signature verification or `THREATS.md`. Then you use the format above and ask the code owner (section 2).
- If you are not sure whether a conflict is trivial, it is not.

## 5. Honesty

- Say plainly what does not work, what you did not check and where the gaps are. Do not write "it works" if you did not run it.
- Criticise our ideas if they are weak, but briefly and with an alternative.
- At a hackathon time matters: if something will take more than ~1h and is not in the demo, say so.

## 6. Git

**Branches:** `feature/bhl-123`, `fix/bhl-123`, `refactor/bhl-123`, `chore/bhl-123` (optional suffix: `feature/bhl-123-login`). Linear links the branch by its ID automatically.

**Language:** code (names, comments), commits, PR titles and branch names are written in English.

**Commits:** `[SCOPE][BHL-123]: description in imperative mood`
- SCOPE is one of: `PROTO` (`packages/protocol`), `ENC` (`apps/encoder`), `DEC` (`apps/decoder`), `INFRA`, `DOCS`, `TEST`
- A commit touches one scope. A PROTO+DEC change is two commits.
- Example: `[PROTO][BHL-24]: add frame encoder`

**PR:**
- Title: `[SCOPE][BHL-123]: description`
- Description per `.github/pull_request_template.md` (What / Why / Verify). A PR without a filled-in Verify does not go to review.
- You do not push to `main`. You do not merge your own PR.
- Merge: squash, after approval by the reviewer (section 8) and a human.

## 7. Architecture (hackathon version)

Fala has no backend and no server. The path looks like this: encoder on a laptop → sound through any speaker or radio → decoder on a phone. The MVP scope is in BHL-9, and infrastructure decisions in BHL-14 (`Decyzja:` comments in Linear).

**Monorepo (TypeScript)**
```
packages/protocol/   # frames, signing and verification, dictionary, point codec; zero dependencies on Node, RN and audio
  SPEC.md            # contract: frame format + test vectors
  THREATS.md         # threat model
packages/tokens/     # design tokens (colours, typography, icons) for the encoder and decoder; no protocol logic
apps/encoder/        # sender console, Electron + React: region state → signature → frames → ggwave → speaker or WAV
apps/decoder/        # Expo / React Native (iOS, dev build): microphone → native mic module (ggwave) → bytes → protocol → UI
  modules/mic/       # Expo module (Swift + ggwave C++): ONLY audio ↔ bytes, zero protocol logic
tools/bench/         # measurement scripts, results in docs/bench.md
tools/keys/          # demo key generation (password-encrypted, outside the repo)
tools/map/           # downloading and cutting the offline map
```
- All protocol and cryptography logic is **only** in `packages/protocol`. The encoder and decoder do not duplicate it, and the native module does not parse frames.
- Dependencies go one way: `apps/* → packages/protocol`, never the other way round.
- You create an interface only when there really are two implementations or you need a mock in a test.

**Decoder UI: atomic design**
```
apps/decoder/src/components/
  atoms/       # Button, Icon, VerificationBadge: no logic, no state
  molecules/   # several atoms together: RegionAlerts, PointCard
  organisms/   # a section with state: ListenPanel, PointsMap
  templates/   # screen layout without data
  screens/     # template + data (state and receiving only here or in hooks)
```
If you do not know whether something is a molecule or an organism: has state → organism, no state → molecule. We do not discuss this for longer than a minute. Design tokens (colours, typography) are in `packages/tokens` (the encoder imports all of them; the decoder takes icons and point types from them and, for now, keeps colours in its own copy in `apps/decoder/src/theme/tokens.ts`).

**Contract (encoder ↔ decoder)**

The contract is the frame format: which bytes go over the sound and what they mean. It is written down **before** the code, and both sides stick to it. You do not guess the byte layout.
- **Where:** `packages/protocol/SPEC.md` together with the test vectors (input → bytes in hex → verification result). It is the single source of truth, and the TS types follow from it.
- **Owners:** Łukasz is responsible for the security part (footer, signature scope, `verify()` statuses), and Karol for frames and type payloads. A change in a given part is approved by its owner.
- **Contract change:** a separate, small PR (scope `PROTO`), approved by the owner of that part. You tag the encoder and decoder people in the PR: they adapt to the contract, but their approval does not block the merge. The PR is merged **before** the code that uses it. The security header (the signed fields) is part of the contract too. You never change it silently in a feature PR.
- **Order:** ticket → PR with SPEC and vectors → implementation in `packages/protocol` → encoder and decoder in parallel.

**Mocks:** the decoder gets bytes from the native module through `listen()` in `apps/decoder/src/audio/`. Any code that fakes real behaviour (e.g. returns the SPEC test vectors instead of receiving) has a `// MOCK: BHL-xxx` comment. Before the demo: `grep -r "MOCK:"` shows what is still faked.

**Security (hard rules)**
- Private keys **never** go into the repo, and key files are in `.gitignore`. In the demo we keep them in a password-encrypted file.
- The signature covers every message field except the signature itself and the frame numbers (`no | frame count` is deliberately not signed, so that a message can be assembled from different repeats, see `SPEC.md`). Any change to the fields is a contract change.
- Message content without the `verified` status never reaches the UI, not even with a warning. Only a neutral "unverified message received" notice may be shown, without content and without alert styling. There is no alarm (sound, vibration), because receiving starts after "Listen".
- Every attack in `THREATS.md` marked as MVP has a test. New attack: test first, then the defence.
- `packages/protocol` does not throw on garbage bytes from the microphone; it returns an error status.

## 8. Review by a second agent

Every PR is checked by an agent that did NOT write it (a separate session: `/review-pr <no>`, see `.claude/commands/review-pr.md`). The PR author does not reply "fixed"; they push the fix and update the Verify section.

## 9. Documentation and stack

- Documentation in the repo is short: `README.md` (project description, structure, how to run it; max ~70 lines). Technical documentation of the apps is in `apps/encoder/README.md` and `apps/decoder/README.md`. Decisions do not go into git.
- **Decisions:** are made in chat with the person you work for. A ticket with the `decision` label and a `Decyzja:` (decision) comment are optional: do not create them unless asked, and do not treat their absence as a blocker. You do not create files in `docs/decisions/` or commit decisions. **Exception:** `packages/protocol/SECURITY.md` holds the rationale for security decisions and a table of their history. Every row links a ticket or PR (BHL-77). Existing `Decyzja:` comments in Linear still apply.
- Keep code comments to a minimum: only in key, truly complex places (e.g. byte layout, cryptography, a library bug workaround). Do not describe what the code does in them. The documentation describes how the system works, not the comments.

**Stack / commands** (from the repo root, after `npm install`; lint = typecheck, ESLint will come in a separate ticket):
```
PROTO: TypeScript, @noble/curves (BLS12-381), vitest        test: npm test                lint: npm run typecheck
ENC:   Electron + React + TypeScript, ggwave (npm), vitest
       run: npm run dev -w @fala/encoder   test: npm test -w @fala/encoder   lint: npm run typecheck
DEC:   Expo / React Native (iOS, dev build), mic module: Swift + ggwave (C++ in the module)
       run: npm run ios:device -w @fala/decoder   test: none (receiving logic is tested by PROTO)   lint: npm run typecheck
INFRA: no server; iOS build from Xcode (free Apple ID: the install is valid for 7 days)
```
