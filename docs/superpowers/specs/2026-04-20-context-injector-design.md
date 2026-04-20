# Context Injector — Design Spec

**Date:** 2026-04-20
**Status:** Approved

## Overview

A GitHub Action that bundles a PR's relevant context (description + key diffs + failing test output) into a pinned markdown comment — ready to copy-paste into any LLM for review.

## Bundled Context

### PR Description
- Title, body, author
- Branch → base branch
- Timestamp of last update

### Diff Snippets
- Top N changed files (default: 10), sorted by change size (most changed first)
- Full unified diff per file
- Excludes noise patterns: `package-lock.json`, `*.min.js`, `*.map`, generated files
- Configurable via `exclude_patterns` input

### Failing Test Output
- From the most recent CI run on this PR
- Test name, failure message, stack trace excerpt
- If all checks pass: shows `✅ All checks passing`

## GitHub Action Spec

**Trigger:** `pull_request` (opened, synchronize, reopened)

**Auth:**
- Mode 1: `GITHUB_TOKEN` env var (fine-grained PAT)
- Mode 2: GitHub App JWT via `GITHUB_APP_ID` + `GITHUB_APP_PRIVATE_KEY`

**Comment behavior:**
- Posted as a pinned PR review comment
- On re-run: edits existing comment (no duplicates)
- Comment thread: single comment, always current

**Inputs:**
| Input | Default | Description |
|-------|---------|-------------|
| `max_files` | `10` | Max changed files to include |
| `exclude_patterns` | `package-lock.json,*.min.js,*.map` | Glob patterns to skip |
| `label_filter` | (none) | Only run if PR has this label |
| `github_token` | `${{ github.token }}` | Auth token |
| `github_app_id` | (none) | App ID for App auth mode |
| `github_app_private_key` | (none) | Private key for App auth mode |

## Output Format

```markdown
## LLM Review Context
_Posted by context-injector action_

### PR: {title} by @{author}
_{head_branch} → {base_branch} · {timestamp}_

> {PR body excerpt}

---

### Changed Files ({n} files, sorted by change size)

**src/index.js** (+42, -8)
```diff
// diff content
```

---

### CI Status

✅ All checks passing

---
*Tip: Paste this into your LLM for PR review context*
```

## Project Structure

```
context-injector/
├── action.yml          # GitHub Action definition (YAML)
├── src/
│   ├── index.js        # Entry point
│   ├── context/
│   │   ├── pr.js       # Fetch PR description + metadata
│   │   ├── diff.js     # Fetch changed files + diffs
│   │   └── ci.js       # Fetch latest CI run + failure summary
│   ├── formatter/
│   │   └── markdown.js # Build the markdown document
│   ├── comment.js      # Post/edit the pinned PR comment
│   └── config.js       # Parse action inputs
├── package.json
├── README.md
└── .github/
    └── workflows/
        └── test.yml    # CI for testing the action itself
```

## Implementation Notes

- Written in Node.js (works with GitHub's `@actions/core`, `@actions/github`)
- Uses GitHub REST API v3 for all data fetching
- Comment thread detection: find existing comment from this action by inspecting comment author or body prefix
- Diff fetching: `pulls/files` endpoint returns up to 300 files, paginated if needed
- CI failures: `checks/runs` API for Actions, or `statuses` API for legacy CI

## Edge Cases

| Scenario | Behavior |
|----------|----------|
| No failing tests | Output `✅ All checks passing` |
| PR has no description | Skips body section |
| No changed files (doc-only PR) | Posts context, skips diff section |
| Comment already exists | Edits existing comment |
| Auth failure | Action fails with clear error |
| Diff file excluded by pattern | Silently skipped |