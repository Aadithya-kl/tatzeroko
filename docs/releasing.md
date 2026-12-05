# Releasing

Nothing is published by merging a pull request into `main`, except the npm packages when the Changesets version pull
request is merged (step 3).

## Workflows

| Workflow | Runs | Does |
|---|---|---|
| `ci.yml` | every pull request, every commit on `main` | lint, build, typecheck, unit tests, packed npm packages; the VSIX built by `scripts/package-vsix.mjs`, installed into a throwaway VS Code and tested (`default` suite, Linux) |
| `verify.yml` | by hand | unit tests and packed npm packages on Linux x64 and arm64, macOS and Windows; the VSIX on macOS and Windows; beside Salesforce's extensions (`coexistence`); with TypeScript 7 (`native`); accuracy on pinned public projects |
| `release.yml` | every commit on `main` | Changesets: opens or updates the version pull request while changesets are pending; once it is merged, publishes `@tatzeroko/language-server` and `@tatzeroko/typescript-plugin` to npm |
| `release.extensions.yml` | a tag `extension-X.Y.Z` on `main`; by hand for a dry run | builds the VSIX once, tests that file on Linux, macOS and Windows, publishes the same file (checked by SHA-256) to the Marketplace and attaches it to the GitHub release |

## Steps

1. Run **Verify** on `main` (Actions → Verify → Run workflow). A failure in `coexistence` or `native` may come from a
   new release of Salesforce's extensions or of TypeScript 7; look before releasing.
2. Optionally, test a release candidate by hand: [manual testing](manual-testing.md).
3. Review and merge the Changesets pull request "chore(release): version packages". This publishes the npm packages
   and tags them (`@tatzeroko/language-server@X.Y.Z`, …).
4. Update the extension's `CHANGELOG.md` for the new version if needed, then tag the extension release on `main`:
   `git tag extension-X.Y.Z && git push origin extension-X.Y.Z`. The extension carries the workspace's own server and
   plugin, so it does not wait for npm.

npm and the Marketplace are reached by trusted publishing (GitHub OIDC), with no stored tokens: each npm package
trusts `release.yml`, and the Marketplace publisher's trusted-publishing policy trusts `release.extensions.yml`.

If the extension's tests pass but publishing fails, do not move the tag: run **Release extensions** by hand with
`tested-run` (the failed run's id) and `tested-sha256` (the SHA-256 in its log). It publishes that run's tested VSIX,
checked by SHA-256, without building or testing again.

The extension package is private to Changesets (`ignore` in `.changeset/config.json`): its version comes from the tag.
`@tatzeroko/core` is private and bundled into the language server, so it is never versioned or published.
