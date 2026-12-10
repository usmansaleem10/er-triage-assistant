# Changesets

Add a changeset with `pnpm changeset` for every change that affects a published package.
On merge to `main`, the release workflow opens a "Version packages" pull request; merging that
pull request publishes the packages to npm with provenance.
