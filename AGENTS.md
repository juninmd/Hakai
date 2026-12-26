# AGENTS.md

Hakai: CLI in Node that deletes directories with a visual animation ("utilitário para apagar aqueles diretórios chatos"). Exposed as the `hakai` binary (`app.js`).

## Stack

- Node modules (`src/`, `app.js`, `require`). No build step.
- Tests: `node --test` (`test/**/*.test.js`).
- Lockfiles: `package-lock.json` and `yarn.lock` are both committed.

## Commands

```bash
npm test                      # node --test "test/**/*.test.js"; there is nothing to install first
node app.js "<temp folder>"   # run the CLI from source. It deletes for real: only on a folder made by mktemp
```

The npm package is `1.0.0` from 2018, older than this code and unsafe with symlinks. Do not document or run `npx hakai`.

## Structure

- `app.js`: CLI entry (the `bin` target). `src/args.js`: options and help text. `src/preview.js`: read-only walk behind `--dry-run`.
- `src/animator.js`: draws the animation on a TTY and falls back to a plain logger otherwise. `src/hakaiFrame.js`: renders one ANSI frame. `src/deleter.js`: removes a tree in place, renaming only folders whose path got long.
- `test/`: unit tests per module, `cli.test.js`, and `test/fixtures/failUnlink.js` (preload that makes `unlinkSync` fail with EACCES on `locked.txt`).
- `docs/hakai.gif`: demo used by the README. `scripts/bench.js`: times the deleter on a synthetic tree.
- `src/guard.js`: refuses protected targets (disk root, home, current folder, system folders) before anything is touched.

## Conventions

- Owner rules: DRY, KISS, SOLID, YAGNI. Each file at most 180 lines. Comments explain why, not what.
- Test coverage target: 80% per module. Mocks and stubs are for tests only; the real implementations stay in `src/`.
- No linter is configured in the repo.

<!-- base-actions-main-policy -->
## GitHub Actions — padrão obrigatório (@main)

- Referencie as actions internas sempre pelo branch, nunca por SHA:
  - `uses: juninmd/base-actions/<action>@main`
  - `uses: juninmd/base-actions/.github/workflows/<arquivo>.yml@main`
- Não fixe `@<sha>` em `juninmd/base-actions`: a atualização é centralizada no
  `main` e passa a valer no próximo run.
- PRs cujos checks não iniciam por billing/spending limit são mesclados pelo bot central
  `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`.
  Para impedir o merge automático de um PR, aplique a label `do-not-merge`.

## Gotchas

- `deleter.js` is destructive. It uses `lstat`, so symlinks are unlinked and never followed. Keep that behavior.
- Test the refusal of protected paths through `protectedReason` or with a fake `HOME` in a temp dir, never by pointing the CLI at a real one.
- `test/fixtures/failUnlink.js` patches `fs` for tests only. Keep it out of `src/`.
