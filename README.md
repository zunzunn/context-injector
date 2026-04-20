# Context Injector

GitHub Action that bundles PR description, changed file diffs, and failing test output into a pinned markdown comment — ready to copy-paste into any LLM for review.

## Setup

1. Add this workflow to your repository at `.github/workflows/context-injector.yml`:

```yaml
name: Context Injector

on:
  pull_request:
    types: [opened, synchronize, reopened]

jobs:
  context:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: ./ # or a reference to this action's repo
        with:
          github_token: ${{ secrets.GITHUB_TOKEN }}
          max_files: 10
          exclude_patterns: "package-lock.json,*.min.js,*.map"
```

2. Push to a PR — the context comment appears automatically.

## Configuration

| Input | Default | Description |
|-------|---------|-------------|
| `github_token` | `github.token` | Auth token |
| `max_files` | `10` | Max files in diff snippets |
| `exclude_patterns` | `package-lock.json,*.min.js,*.map` | Files to skip |
| `label_filter` | (none) | Only run on PRs with this label |

## How it works

1. Fetches PR title, body, author, and branch info
2. Gets the top N changed files sorted by change size (additions + deletions)
3. Fetches the latest CI check runs and extracts failures
4. Builds a markdown document and posts it as a pinned PR comment
5. On re-run, edits the existing comment (no duplicates)

## License

MIT
