# Continuous integration

Run CI on every pull request, push to main, and manual dispatch. Review the
latest successful verify job before merging. A newer run cancels older runs
for the same ref. The workflow has read-only repository access.

## Local checks

Use Node.js 24 in a clean checkout.

1. Run `npm ci --ignore-scripts` with the committed lockfile.
2. Run `npm run check` for type checking, bundling, reference bank verification,
   UI syntax checks and tests.
3. Run `npx playwright install chromium` once, then `npm run test:browser`.
   Set `PLAYWRIGHT_CHANNEL=msedge` to use an installed Edge instead.
4. Run `npm run stage` to create and smoke-test a fresh release directory.
   Move any previous release directory aside before staging again.

## Review rules

- Use Conventional Commits and keep tests with the behavior they cover.
- Keep tests independent of live providers, API keys and user profiles.
  The integration test records fetch destinations and accepts only its
  temporary loopback service and gateway.
- Review changes to dependencies, network destinations, local file reads
  and plugin permissions. Document changes in the installation notes.
- Update the pinned lmfpd-data version and lockfile to refresh fingerprints.
  Verify SDK compatibility and review upstream license changes.
- Commit the rebuilt entry and bank in `dist/` with their source changes.
  CI rejects missing or stale files. Magpie's GitHub installer skips build scripts.
- Run browser regressions against synthetic models. Cover provider changes,
  model identity, interrupted streams and uncalibrated rankings.

## Distribution

The verify job uploads a ZIP from the explicit file list in scripts/package.mjs
for 14 days. It includes the compiled entry, page, reference bank, runtime
manifest, both READMEs, previews, MIT license and third-party notices.
Download and extract the artifact before
selecting its folder in Magpie. CI does not publish releases or npm packages.
