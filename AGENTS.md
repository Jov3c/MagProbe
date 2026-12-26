# MagProbe

Build model verification for Magpie using checks adapted from Dubias.
Keep Magpie integration separate from the logic that evaluates model responses.
Check the upstream license and preserve required notices when adapting code.

## Development

- Use English for identifiers, comments, developer documentation, and commits.
- Keep the Chinese README.md and English README.en.md in sync. Preserve the
  upstream MIT license and include third-party notices in every package.
- Default to Simplified Chinese in the UI and keep English translations in sync.
- Keep changes focused. Prefer direct code and introduce abstractions only
  when they simplify existing behavior.
- Use descriptive names. Comment only when a constraint or decision would
  otherwise be hard to understand.
- Validate external inputs at the boundary. Trust established internal
  contracts and handle errors where recovery or useful context is possible.
- Never log credentials or commit real API keys.
- Distinguish a failed request from evidence of a model mismatch.

## Verification

- Cover changed behavior with focused tests. Use recorded, sanitized fixtures
  or synthetic responses for model checks.
- Run relevant tests and configured checks before committing. Report any
  checks you could not run.

## Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
Use `type(optional-scope): summary` with an imperative English summary and
no trailing period. Keep each commit to one logical change.

Examples:

- `feat(probe): compare model responses against expected behavior`
- `fix(ui): show timeouts as inconclusive`
- `test(probe): cover empty responses`

## Continuous integration

Follow [.github/CI.md](.github/CI.md). Run `npm run check` and `npm run test:browser`
before committing. Include regenerated runtime files in `dist/` and verify
packaging changes with `npm run stage` in a clean checkout.
