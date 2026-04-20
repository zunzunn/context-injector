import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractFailingChecks, formatFailures } from './ci.js';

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
    const longText = 'x'.repeat(1000);
    const failures = [
      { name: 'Test', output: { text: longText } },
    ];

    const formatted = formatFailures(failures);
    // Should be truncated to 500 chars + "... (truncated)"
    assert.ok(formatted.length < 600);
    assert.ok(formatted.includes('... (truncated)'));
  });
});
