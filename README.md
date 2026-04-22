# Fluxomind Deploy Action

Official GitHub Action to deploy Fluxomind extensions from CI to tenant sandbox or production.

Thin wrapper around [`@fluxomind/cli`](https://github.com/fluxomind/fmx) — invokes `fmx deploy` with the appropriate token + environment.

## Usage

```yaml
name: Deploy
on:
  push:
    branches: [main]
    tags: ['v*.*.*']

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: fluxomind/deploy-action@v1
        with:
          token: ${{ secrets.FLUXOMIND_DEPLOY_TOKEN }}
          environment: ${{ github.ref_type == 'tag' && 'production' || 'staging' }}
```

## Inputs

| Name | Required | Default | Description |
|------|----------|---------|-------------|
| `token` | ✅ | — | Fluxomind deploy token (obtain via `fmx auth login`, store in tenant secret `FLUXOMIND_DEPLOY_TOKEN`) |
| `environment` | — | `staging` | Target environment: `staging` or `production` |
| `extension-path` | — | `.` | Path to the extension folder relative to repo root |
| `cli-version` | — | `latest` | Version of `@fluxomind/cli` to use (`latest`, `alpha`, or a specific semver) |

## Outputs

| Name | Description |
|------|-------------|
| `deployment-id` | UUID of the deployment row created in the tenant sandbox |
| `version` | Semver string of the deployed extension |

## Versioning Policy

Follows industry convention (`actions/checkout@v4`, `actions/setup-node@v4`):

| Tag | Type | Usage |
|-----|------|-------|
| `v1.0.0` | **Immutable** semver | Pin here for maximum supply chain safety |
| `v1` | **Mutable** major alias | Recommended default — receives patches + compatible features |
| `v2` | New major | Breaking changes announced at least 90 days in advance |
| `main` | Bleeding edge | **Not recommended for production** |

### Which to use

- **Production critical**: pin to `@v1.0.0` (or latest patch `@v1.2.3`) — zero surprises.
- **Default**: `@v1` — still safe, receives bug fixes automatically.
- **Experimental**: `@main` — only for testing unreleased changes.

## Supply Chain Security

This Action is published under the Fluxomind org with hardened supply chain controls:

- **2FA required** on all maintainer accounts
- **Signed commits** enforced on `main`
- **Branch protection** with required PR reviews + status checks
- **CODEOWNERS** restricted to Platform Engineering
- **Dependabot** enabled for dependency patches
- **SLSA** build attestation (work in progress — tag `v1.0.0` marks initial compliance)
- `dist/index.js` bundled via `@vercel/ncc` and committed with source (GitHub Actions does not run `npm install` at runtime)

### Reporting security issues

Please email `security@fluxomind.dev` — do not open public issues for vulnerabilities.

## Development

```bash
npm install
npm run lint     # tsc --noEmit
npm test         # jest (mocks @actions/core + @actions/exec)
npm run build    # ncc → dist/index.js
```

### Release process (for maintainers)

1. Update `package.json` version (`X.Y.Z`)
2. `npm run prepare-release` (runs lint + test + build)
3. Commit `dist/` + push to `main`
4. Tag `vX.Y.Z` + push → `release.yml` workflow creates GitHub Release
5. Re-tag `v1` to point at new patch: `git tag -f v1 && git push --tags --force`

## License

MIT — see [LICENSE](./LICENSE).

## Related

- [`github.com/fluxomind/fmx`](https://github.com/fluxomind/fmx) — the `@fluxomind/cli` package this Action wraps
- [Fluxomind docs](https://docs.fluxomind.dev) — full platform documentation
