# Handoff: chart audit and review

Updated 24 December 2026.

- **Released:** `@howells/hairline@0.5.0` is the latest on npm.
- **Review of 0.5.0:** all 107 charts were reviewed against `docs/REFINE.md`. The findings are in `reports/review-0.5.0/findings.json` and on the "Review · 0.5.0" page of the Paper file "Hairline". The fixes are on `main`, unreleased; the changesets in `.changeset/` describe them.
- **To release:** merge the "Version Packages" pull request. It carries breaking minor changes: data is required everywhere, `note` is gone, `Violin`'s `unit` changed meaning, and gallery wording is no longer built in.
- **After a visual change:** run `pnpm generate:baselines` (Docker, never macOS) and commit `acceptance/baselines/`.
