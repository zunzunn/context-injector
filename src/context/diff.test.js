import { describe, it } from 'node:test';
import assert from 'node:assert';
import { matchesGlob, sortByChangeSize, filterFiles, changeSize, summarizeFile, fetchChangedFiles } from './diff.js';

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

  it('summarizeFile maps to correct shape', () => {
    const raw = {
      filename: 'src/app.js',
      status: 'modified',
      additions: 20,
      deletions: 5,
      patch: '--- a/src/app.js\n+++ b/src/app.js',
    };

    const summarized = summarizeFile(raw);

    assert.strictEqual(summarized.filename, 'src/app.js');
    assert.strictEqual(summarized.status, 'modified');
    assert.strictEqual(summarized.additions, 20);
    assert.strictEqual(summarized.deletions, 5);
    assert.strictEqual(summarized.patch, '--- a/src/app.js\n+++ b/src/app.js');
    assert.strictEqual(summarized.changeSize, 25);
  });

  it('summarizeFile handles missing fields with defaults', () => {
    const raw = { filename: 'new.txt', status: 'added' };
    const summarized = summarizeFile(raw);

    assert.strictEqual(summarized.additions, 0);
    assert.strictEqual(summarized.deletions, 0);
    assert.strictEqual(summarized.patch, '');
  });

  it('fetchChangedFiles calls API and maps results', async () => {
    const mockOctokit = {
      rest: {
        pulls: {
          listFiles: async ({ owner, repo, pull_number, per_page }) => {
            assert.strictEqual(owner, 'myorg');
            assert.strictEqual(repo, 'myrepo');
            assert.strictEqual(pull_number, 42);
            assert.strictEqual(per_page, 100);
            return {
              data: [
                { filename: 'a.txt', status: 'added', additions: 5, deletions: 0, patch: 'patch-a' },
                { filename: 'b.txt', status: 'modified', additions: 3, deletions: 1, patch: 'patch-b' },
              ],
            };
          },
        },
      },
    };

    const result = await fetchChangedFiles(mockOctokit, 42, 'myorg', 'myrepo');

    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].filename, 'a.txt');
    assert.strictEqual(result[0].changeSize, 5);
    assert.strictEqual(result[1].filename, 'b.txt');
    assert.strictEqual(result[1].changeSize, 4);
  });
});
