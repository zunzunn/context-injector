import { describe, it } from 'node:test';
import assert from 'node:assert';
import { extractPrData } from './pr.js';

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
    assert.strictEqual(result.hasDescription, true);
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
