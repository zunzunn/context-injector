import { describe, it } from 'node:test';
import assert from 'node:assert';
import { matchesGlob, sortByChangeSize, filterFiles, changeSize } from './diff.js';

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
