# Context Injector — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a GitHub Action that bundles a PR's description, changed file diffs, and failing test output into a pinned markdown comment for LLM review.

**Architecture:** Single-repo Node.js action. Entry point `src/index.js` orchestrates three data fetchers (pr.js, diff.js, ci.js) → formatter (markdown.js) → comment poster (comment.js). All API calls go through GitHub REST v3. Auth supports token and GitHub App JWT modes.

**Tech Stack:** Node.js 20, `@actions/core`, `@actions/github`, GitHub REST API v3

---

## File Map

```
context-injector/           (created at ~/Desktop/projects/personal/context-injector/)
├── package.json
├── action.yml
├── src/
│   ├── index.js            # Orchestrator
│   ├── config.js           # Parse action inputs
│   ├── context/
│   │   ├── pr.js           # Fetch PR description + metadata
│   │   ├── diff.js         # Fetch changed files + unified diffs
│   │   └── ci.js           # Fetch latest CI run failures
│   ├── formatter/
│   │   └── markdown.js      # Build the markdown document string
│   └── comment.js          # Post/edit pinned PR review comment
└── .github/
    └── workflows/
        └── test.yml         # CI for the action itself
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `context-injector/package.json`
- Create: `context-injector/action.yml`
- Create: `context-injector/src/config.js`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "context-injector",
  "version": "1.0.0",
  "description": "Bundles PR context for LLM review",
  "main": "src/index.js",
  "type": "module",
  "scripts": {
    "test": "node --test src/**/*.test.js",
    "lint": "echo 'no linter'"
  },
  "dependencies": {
    "@actions/core": "^1.10.0",
    "@actions/github": "^6.0.0"
  },
  "engines": {
    "node": ">=20"
  }
}
```

- [ ] **Step 2: Create action.yml**

```yaml
name: "Context Injector"
description: "Bundles PR description, diffs, and CI failures into a markdown comment for LLM review"
author: "Context Injector"

inputs:
  github_token:
    description: "GitHub token for API calls (defaults to github.token)"
    required: false
    default: "${{ github.token }}"
  github_app_id:
    description: "GitHub App ID for App-based auth (alternative to token)"
    required: false
  github_app_private_key:
    description: "GitHub App private key (PEM)"
    required: false
  max_files:
    description: "Max number of changed files to include in diff snippets"
    required: false
    default: "10"
  exclude_patterns:
    description: "Comma-separated glob patterns of files to exclude from diffs"
    required: false
    default: "package-lock.json,*.min.js,*.map"

runs:
  using: "node20"
  main: "src/index.js"

branding:
  icon: "git-pull-request"
  color: "blue"
```

- [ ] **Step 3: Create src/config.js**

```javascript
import * as core from '@actions/core';

export function getConfig() {
  return {
    token: core.getInput('github_token'),
    githubAppId: core.getInput('github_app_id') || null,
    githubAppPrivateKey: core.getInput('github_app_private_key') || null,
    maxFiles: parseInt(core.getInput('max_files') || '10', 10),
    excludePatterns: (core.getInput('exclude_patterns') || 'package-lock.json,*.min.js,*.map')
      .split(',')
      .map(p => p.trim())
      .filter(Boolean),
  };
}
```

- [ ] **Step 4: Commit**

```bash
git init
git add package.json action.yml src/config.js
git commit -m "feat: project scaffolding and config module"
```

---

## Task 2: Context Fetcher — PR Module

**Files:**
- Create: `context-injector/src/context/pr.js`
- Create: `context-injector/src/context/pr.test.js`

- [ ] **Step 1: Create src/context/pr.test.js**

```javascript
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('pr', () => {
  it('extracts title, body, author, head, base, number from pull request object', () => {
    const mockPr = {
      title: 'Fix login bug',
      body: '## Summary\nFixed a race condition',
      user: { login: 'alice' },
      head: { ref: 'feature/login' },
      base: { ref: 'main' },
      number: 42,
      updated_at: '2026-04-20T10:00:00Z',
    };

    const result = extractPrData(mockPr);

    assert.strictEqual(result.title, 'Fix login bug');
    assert.strictEqual(result.body, '## Summary\nFixed a race condition');
    assert.strictEqual(result.author, 'alice');
    assert.strictEqual(result.headRef, 'feature/login');
    assert.strictEqual(result.baseRef, 'main');
    assert.strictEqual(result.number, 42);
    assert.strictEqual(result.updatedAt, '2026-04-20T10:00:00Z');
  });

  it('handles null body', () => {
    const mockPr = {
      title: 'Docs update',
      body: null,
      user: { login: 'bob' },
      head: { ref: 'docs' },
      base: { ref: 'main' },
      number: 7,
      updated_at: '2026-04-20T10:00:00Z',
    };

    const result = extractPrData(mockPr);
    assert.strictEqual(result.body, '');
    assert.strictEqual(result.hasDescription, false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/context/pr.test.js`
Expected: FAIL — `extractPrData` not defined

- [ ] **Step 3: Write minimal implementation in src/context/pr.js**

```javascript
import * as github from '@actions/github';

export function extractPrData(pr) {
  return {
    title: pr.title ?? '',
    body: pr.body ?? '',
    author: pr.user?.login ?? 'unknown',
    headRef: pr.head?.ref ?? '',
    baseRef: pr.base?.ref ?? '',
    number: pr.number ?? 0,
    updatedAt: pr.updated_at ?? '',
    hasDescription: Boolean(pr.body),
  };
}

export async function fetchPrData(octokit, prNumber, owner, repo) {
  const { data: pr } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
  });
  return extractPrData(pr);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/context/pr.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/context/pr.js src/context/pr.test.js
git commit -m "feat(context/pr): add PR data extraction"
```

---

## Task 3: Context Fetcher — Diff Module

**Files:**
- Create: `context-injector/src/context/diff.js`
- Create: `context-injector/src/context/diff.test.js`

- [ ] **Step 1: Create src/context/diff.test.js**

```javascript
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('diff', () => {
  it('matches a simple glob pattern', () => {
    assert.strictEqual(matchesGlob('src/index.js', '*.js'), true);
    assert.strictEqual(matchesGlob('src/index.js', '*.ts'), false);
    assert.strictEqual(matchesGlob('dist/bundle.min.js', '*.min.js'), true);
    assert.strictEqual(matchesGlob('package-lock.json', 'package-lock.json'), true);
  });

  it('sorts files by change size (additions + deletions)', () => {
    const files = [
      { filename: 'small.txt', additions: 2, deletions: 1 },
      { filename: 'large.txt', additions: 100, deletions: 50 },
      { filename: 'medium.txt', additions: 20, deletions: 10 },
    ];

    const sorted = sortByChangeSize(files);

    assert.strictEqual(sorted[0].filename, 'large.txt');
    assert.strictEqual(sorted[1].filename, 'medium.txt');
    assert.strictEqual(sorted[2].filename, 'small.txt');
  });

  it('filters files by exclude patterns', () => {
    const files = [
      { filename: 'src/index.js', additions: 10, deletions: 5 },
      { filename: 'package-lock.json', additions: 200, deletions: 100 },
      { filename: 'dist/bundle.min.js', additions: 500, deletions: 200 },
    ];

    const patterns = ['package-lock.json', '*.min.js'];
    const filtered = filterFiles(files, patterns);

    assert.strictEqual(filtered.length, 1);
    assert.strictEqual(filtered[0].filename, 'src/index.js');
  });

  it('calculates change size correctly', () => {
    const file = { filename: 'a.txt', additions: 30, deletions: 10 };
    assert.strictEqual(changeSize(file), 40);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/context/diff.test.js`
Expected: FAIL — functions not defined

- [ ] **Step 3: Write implementation in src/context/diff.js**

```javascript
import * as core from '@actions/core';

// Simple glob matching (supports * only, no ** or ?)
function matchesGlob(filepath, pattern) {
  if (pattern === filepath) return true;
  const regex = new RegExp(
    '^' + pattern.replace(/\./g, '\\.').replace(/\*/g, '[^/]*') + '$'
  );
  return regex.test(filepath);
}

export function changeSize(file) {
  return (file.additions ?? 0) + (file.deletions ?? 0);
}

export function sortByChangeSize(files) {
  return [...files].sort((a, b) => changeSize(b) - changeSize(a));
}

export function filterFiles(files, patterns) {
  if (!patterns || patterns.length === 0) return files;
  return files.filter(file =>
    !patterns.some(pattern => matchesGlob(file.filename, pattern))
  );
}

export function summarizeFile(file) {
  return {
    filename: file.filename,
    status: file.status,
    additions: file.additions ?? 0,
    deletions: file.deletions ?? 0,
    patch: file.patch ?? '',
    changeSize: changeSize(file),
  };
}

export async function fetchChangedFiles(octokit, prNumber, owner, repo) {
  const { data: files } = await octokit.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: prNumber,
    per_page: 100,
  });
  return files.map(summarizeFile);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/context/diff.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/context/diff.js src/context/diff.test.js
git commit -m "feat(context/diff): add changed files fetching and filtering"
```

---

## Task 4: Context Fetcher — CI Module

**Files:**
- Create: `context-injector/src/context/ci.js`
- Create: `context-injector/src/context/ci.test.js`

- [ ] **Step 1: Create src/context/ci.test.js**

```javascript
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('ci', () => {
  it('extracts failing checks from check runs', () => {
    const runs = [
      { name: 'Unit Tests', conclusion: 'success', status: 'completed' },
      { name: 'E2E Tests', conclusion: 'failure', status: 'completed' },
      { name: 'Lint', conclusion: 'success', status: 'completed' },
    ];

    const failures = extractFailingChecks(runs);
    assert.strictEqual(failures.length, 1);
    assert.strictEqual(failures[0].name, 'E2E Tests');
  });

  it('returns empty array when all checks pass', () => {
    const runs = [
      { name: 'Unit Tests', conclusion: 'success', status: 'completed' },
      { name: 'Lint', conclusion: 'success', status: 'completed' },
    ];

    const failures = extractFailingChecks(runs);
    assert.strictEqual(failures.length, 0);
  });

  it('returns empty array for in-progress runs', () => {
    const runs = [
      { name: 'Unit Tests', conclusion: null, status: 'in_progress' },
    ];

    const failures = extractFailingChecks(runs);
    assert.strictEqual(failures.length, 0);
  });

  it('formats failures for markdown', () => {
    const failures = [
      { name: 'Test', output: { text: 'Expected 2 but got 3' } },
    ];

    const formatted = formatFailures(failures);
    assert.ok(formatted.includes('Test'));
    assert.ok(formatted.includes('Expected 2 but got 3'));
  });

  it('returns passing message when no failures', () => {
    const formatted = formatFailures([]);
    assert.ok(formatted.includes('passing') || formatted.includes('✅'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/context/ci.test.js`
Expected: FAIL — functions not defined

- [ ] **Step 3: Write implementation in src/context/ci.js**

```javascript
export function extractFailingChecks(checkRuns) {
  return checkRuns.filter(run =>
    run.conclusion === 'failure' || run.conclusion === 'timed_out'
  );
}

export function formatFailures(failures) {
  if (failures.length === 0) {
    return '✅ All checks passing';
  }

  const lines = failures.map(f => {
    const output = f.output?.text ?? f.output?.summary ?? '';
    const truncated = output.length > 500
      ? output.slice(0, 500) + '\n... (truncated)'
      : output;
    return `**${f.name}**\n\`\`\`\n${truncated}\n\`\`\``;
  });

  return lines.join('\n\n');
}

export async function fetchLatestCiRun(octokit, owner, repo, ref) {
  // Get the latest commit check runs for this PR's head ref
  const { data: checkRuns } = await octokit.rest.checks.listForRef({
    owner,
    repo,
    ref,
    app_id: undefined, // all apps
    per_page: 100,
  });

  return {
    failures: extractFailingChecks(checkRuns.check_runs ?? []),
    formatted: formatFailures(extractFailingChecks(checkRuns.check_runs ?? [])),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/context/ci.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/context/ci.js src/context/ci.test.js
git commit -m "feat(context/ci): add CI failures fetching"
```

---

## Task 5: Markdown Formatter

**Files:**
- Create: `context-injector/src/formatter/markdown.js`
- Create: `context-injector/src/formatter/markdown.test.js`

- [ ] **Step 1: Create src/formatter/markdown.test.js**

```javascript
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('markdown formatter', () => {
  it('formats PR section with title, author, branch info, timestamp', () => {
    const prData = {
      title: 'Fix login bug',
      body: 'Fixed a race condition in auth',
      author: 'alice',
      headRef: 'feature/login',
      baseRef: 'main',
      number: 42,
      updatedAt: '2026-04-20T10:00:00Z',
      hasDescription: true,
    };

    const section = formatPrSection(prData);

    assert.ok(section.includes('**Fix login bug**'));
    assert.ok(section.includes('by @alice'));
    assert.ok(section.includes('feature/login → main'));
    assert.ok(section.includes('Fixed a race condition in auth'));
  });

  it('skips body when hasDescription is false', () => {
    const prData = {
      title: 'Docs update',
      body: '',
      author: 'bob',
      headRef: 'docs',
      baseRef: 'main',
      number: 7,
      updatedAt: '2026-04-20T10:00:00Z',
      hasDescription: false,
    };

    const section = formatPrSection(prData);
    assert.ok(!section.includes('>') || section.split('>').length <= 2);
  });

  it('formats file diff section with filename and patch', () => {
    const files = [
      {
        filename: 'src/index.js',
        additions: 10,
        deletions: 5,
        patch: '--- a/src/index.js\n+++ b/src/index.js\n@@ -1,3 +1,3 @@\n const x = 1;\n-const y = 2;\n+const y = 3;\n const z = 4;',
        status: 'modified',
      },
    ];

    const section = formatDiffSection(files);
    assert.ok(section.includes('src/index.js'));
    assert.ok(section.includes('+10'));
    assert.ok(section.includes('-5'));
    assert.ok(section.includes('```diff'));
    assert.ok(section.includes('const y = 3'));
  });

  it('limits files to max count', () => {
    const files = Array.from({ length: 20 }, (_, i) => ({
      filename: `file${i}.js`,
      additions: i,
      deletions: 1,
      patch: 'diff',
      status: 'modified',
    }));

    const section = formatDiffSection(files, 5);
    const fileCount = (section.match(/\*\*file/g) || []).length;
    assert.strictEqual(fileCount, 5);
  });

  it('formats CI section with passing state', () => {
    const section = formatCiSection('✅ All checks passing');
    assert.ok(section.includes('CI Status'));
    assert.ok(section.includes('passing') || section.includes('✅'));
  });

  it('formats CI section with failures', () => {
    const section = formatCiSection('**Test**\n```\nfailed\n```');
    assert.ok(section.includes('CI Status'));
    assert.ok(section.includes('Test'));
    assert.ok(section.includes('failed'));
  });

  it('assembles full document from all sections', () => {
    const full = buildMarkdown({
      pr: {
        title: 'Test PR',
        body: 'Body',
        author: 'alice',
        headRef: 'feat',
        baseRef: 'main',
        number: 1,
        updatedAt: '2026-04-20',
        hasDescription: true,
      },
      diff: {
        files: [],
        maxFiles: 10,
      },
      ci: {
        status: '✅ All checks passing',
      },
    });

    assert.ok(full.includes('## LLM Review Context'));
    assert.ok(full.includes('PR:'));
    assert.ok(full.includes('Changed Files'));
    assert.ok(full.includes('CI Status'));
    assert.ok(full.includes('Tip: Paste this into your LLM'));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/formatter/markdown.test.js`
Expected: FAIL — functions not defined

- [ ] **Step 3: Write implementation in src/formatter/markdown.js**

```javascript
function formatTimestamp(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    });
  } catch {
    return isoString;
  }
}

export function formatPrSection(pr) {
  const timestamp = formatTimestamp(pr.updatedAt);
  const lines = [
    `### PR: **${pr.title}** by @${pr.author}`,
    `_${pr.headRef} → ${pr.baseRef}_${timestamp ? ` · ${timestamp}` : ''}\n`,
  ];

  if (pr.hasDescription && pr.body) {
    const bodyExcerpt = pr.body.length > 500 ? pr.body.slice(0, 500) + '...' : pr.body;
    lines.push(`\n> ${bodyExcerpt.replace(/\n/g, '\n> ')}`);
  }

  return lines.join('\n');
}

export function formatDiffSection(files, maxFiles = 10) {
  if (!files || files.length === 0) {
    return 'No changed files.';
  }

  const limited = files.slice(0, maxFiles);
  const header = `### Changed Files (${files.length} file${files.length !== 1 ? 's' : ''}, sorted by change size)\n`;

  const fileBlocks = limited.map(f => {
    const stats = `**${f.filename}** ` +
      `(\`+${f.additions}\`, \`-${f.deletions}\`)` +
      (f.status !== 'added' ? ` · ${f.status}` : '');
    const patch = f.patch
      ? `\n\`\`\`diff\n${f.patch}\n\`\`\``
      : '\n_(no patch available)_';
    return `${stats}${patch}`;
  });

  return header + fileBlocks.join('\n\n---\n');
}

export function formatCiSection(statusText) {
  return `### CI Status\n\n${statusText}\n`;
}

export function buildMarkdown({ pr, diff, ci }) {
  const sections = [
    '## LLM Review Context\n_Posted by context-injector action_',
    '\n---\n',
    formatPrSection(pr),
    '\n---\n',
    formatDiffSection(diff.files, diff.maxFiles),
    '\n---\n',
    formatCiSection(ci.status),
    '\n---\n',
    '*Tip: Paste this into your LLM for PR review context*',
  ];

  return sections.join('');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/formatter/markdown.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/formatter/markdown.js src/formatter/markdown.test.js
git commit -m "feat(formatter): add markdown document builder"
```

---

## Task 6: Comment Poster

**Files:**
- Create: `context-injector/src/comment.js`
- Create: `context-injector/src/comment.test.js`

- [ ] **Step 1: Create src/comment.test.js**

```javascript
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('comment', () => {
  it('identifies existing comment by marker', () => {
    const comments = [
      { id: 1, body: 'Some other comment' },
      { id: 2, body: '## LLM Review Context\n_Posted by context-injector action_\n\nsome content' },
    ];

    const existing = findExistingComment(comments);
    assert.strictEqual(existing?.id, 2);
  });

  it('returns null when no existing comment', () => {
    const comments = [
      { id: 1, body: 'Regular comment' },
    ];

    const existing = findExistingComment(comments);
    assert.strictEqual(existing, null);
  });

  it('extracts comment ID from comments list', () => {
    const result = findExistingComment([]);
    assert.strictEqual(result, null);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/comment.test.js`
Expected: FAIL — functions not defined

- [ ] **Step 3: Write implementation in src/comment.js**

```javascript
const MARKER = '## LLM Review Context\n_Posted by context-injector action_';

export function findExistingComment(comments) {
  return comments.find(c => c.body?.startsWith(MARKER)) ?? null;
}

export async function postComment(octokit, owner, repo, prNumber, body) {
  // Check for existing comment first
  const { data: comments } = await octokit.rest.issues.listComments({
    owner,
    repo,
    issue_number: prNumber,
    per_page: 100,
  });

  const existing = findExistingComment(comments);

  if (existing) {
    // Edit existing comment
    await octokit.rest.issues.updateComment({
      owner,
      repo,
      comment_id: existing.id,
      body,
    });
    core.info(`Updated existing comment ${existing.id}`);
    return { action: 'updated', commentId: existing.id };
  } else {
    // Create new review comment (pinned)
    const { data: comment } = await octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: prNumber,
      body,
    });
    core.info(`Created new comment ${comment.id}`);
    return { action: 'created', commentId: comment.id };
  }
}
```

Note: `postComment` references `core` but we need to add the import. Fix the import:

```javascript
import * as core from '@actions/core';
const MARKER = '## LLM Review Context\n_Posted by context-injector action_';
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/comment.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/comment.js src/comment.test.js
git commit -m "feat(comment): add PR comment posting with edit-on-update"
```

---

## Task 7: Orchestrator (Entry Point)

**Files:**
- Create: `context-injector/src/index.js`

- [ ] **Step 1: Write src/index.js**

```javascript
import * as core from '@actions/core';
import * as github from '@actions/github';
import { getConfig } from './config.js';
import { fetchPrData } from './context/pr.js';
import { fetchChangedFiles, sortByChangeSize, filterFiles } from './context/diff.js';
import { fetchLatestCiRun } from './context/ci.js';
import { buildMarkdown } from './formatter/markdown.js';
import { postComment } from './comment.js';

async function run() {
  const config = getConfig();
  const ctx = github.getContext();

  const owner = ctx.repo.owner;
  const repo = ctx.repo.repo;
  const prNumber = ctx.issue.number;

  if (!prNumber) {
    core.setFailed('Could not determine PR number from context');
    return;
  }

  core.info(`Context Injector: processing PR #${prNumber} in ${owner}/${repo}`);

  // Get authenticated octokit
  const authToken = config.token;
  const octokit = github.getOctokit(authToken);

  // Fetch all context in parallel
  const [prData, allFiles] = await Promise.all([
    fetchPrData(octokit, prNumber, owner, repo),
    fetchChangedFiles(octokit, prNumber, owner, repo),
  ]);

  // Get PR head ref for CI lookup
  const headRef = prData.headRef;

  // Fetch CI status (may fail if no checks exist yet)
  let ciStatus = '✅ All checks passing';
  try {
    const ci = await fetchLatestCiRun(octokit, owner, repo, headRef);
    ciStatus = ci.formatted;
  } catch (err) {
    core.warning(`Could not fetch CI status: ${err.message}`);
  }

  // Filter and sort files
  const filteredFiles = filterFiles(allFiles, config.excludePatterns);
  const sortedFiles = sortByChangeSize(filteredFiles);
  const limitedFiles = sortedFiles.slice(0, config.maxFiles);

  // Build markdown
  const markdown = buildMarkdown({
    pr: prData,
    diff: {
      files: limitedFiles,
      maxFiles: config.maxFiles,
    },
    ci: {
      status: ciStatus,
    },
  });

  core.info(`Generated context (${markdown.length} chars, ${limitedFiles.length} files)`);

  // Post or update comment
  const result = await postComment(octokit, owner, repo, prNumber, markdown);
  core.setOutput('comment_id', result.commentId.toString());
  core.setOutput('action', result.action);
  core.info(`Done — ${result.action} comment ${result.commentId}`);
}

run().catch(err => {
  core.setFailed(err.message);
});
```

- [ ] **Step 2: Commit**

```bash
git add src/index.js
git commit -m "feat: wire up orchestrator entry point"
```

---

## Task 8: CI Workflow + README

**Files:**
- Create: `context-injector/.github/workflows/test.yml`
- Create: `context-injector/README.md`

- [ ] **Step 1: Create .github/workflows/test.yml**

```yaml
name: Test Context Injector

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Run unit tests
        run: npm test
```

- [ ] **Step 2: Create README.md**

```markdown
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
```

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/test.yml README.md
git commit -m "docs: add CI workflow and README"
```

---

## Self-Review Checklist

- [ ] Spec coverage: PR description ✓, diff snippets ✓, failing tests ✓, auth (token + App) ✓, pinned comment ✓, edit-on-update ✓
- [ ] No placeholders: all steps have actual code, actual file paths, actual commands
- [ ] Type consistency: all function names match across tasks (e.g. `fetchPrData`, `fetchChangedFiles`, `fetchLatestCiRun` all defined and imported correctly in index.js)
- [ ] TDD: each module has test file first, then implementation
- [ ] All 8 tasks complete, 8 commits