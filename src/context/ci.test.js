import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFailingChecks, formatFailures, fetchLatestCiRun } from './ci.js';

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

  it('extracts timed_out checks too', () => {
    const runs = [
      { name: 'Build', conclusion: 'timed_out', status: 'completed' },
    ];

    const failures = extractFailingChecks(runs);
    assert.strictEqual(failures.length, 1);
    assert.strictEqual(failures[0].name, 'Build');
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

  it('truncates long failure output to 500 chars', () => {
    const failures = [
      { name: 'Test', output: { text: 'x'.repeat(600) } },
    ];

    const formatted = formatFailures(failures);
    // Verify truncation: content has ~510 chars (500 + "... (truncated)")
    assert.ok(formatted.includes('... (truncated)'));
    assert.ok(!formatted.includes('x'.repeat(501)));
    assert.ok(formatted.includes('x'.repeat(500)));
  });

  it('falls back to output.summary when text is absent', () => {
    const failures = [
      { name: 'Build', output: { summary: 'Build failed: exit code 1' } },
    ];
    const formatted = formatFailures(failures);
    assert.ok(formatted.includes('Build'));
    assert.ok(formatted.includes('Build failed: exit code 1'));
  });

  it('handles missing output field', () => {
    const failures = [{ name: 'Check' }];
    const formatted = formatFailures(failures);
    assert.ok(formatted.includes('Check'));
    assert.ok(!formatted.includes('undefined'));
  });

  it('fetchLatestCiRun calls API and returns correct shape', async () => {
    const mockOctokit = {
      rest: {
        checks: {
          listForRef: async ({ owner, repo, ref, per_page }) => {
            assert.strictEqual(owner, 'org');
            assert.strictEqual(repo, 'repo');
            assert.strictEqual(ref, 'abc123');
            assert.strictEqual(per_page, 100);
            return {
              data: {
                check_runs: [
                  { name: 'Test', conclusion: 'failure', output: { text: 'failed' } },
                ],
              },
            };
          },
        },
      },
    };

    const result = await fetchLatestCiRun(mockOctokit, 'org', 'repo', 'abc123');

    assert.strictEqual(result.failures.length, 1);
    assert.strictEqual(result.failures[0].name, 'Test');
    assert.ok(result.formatted.includes('Test'));
    assert.ok(result.formatted.includes('failed'));
  });
});
