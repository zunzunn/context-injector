import { describe, it } from 'node:test';
import assert from 'node:assert';
import { formatPrSection, formatDiffSection, formatCiSection, buildMarkdown } from './markdown.js';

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
