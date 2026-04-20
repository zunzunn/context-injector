import { describe, it } from 'node:test';
import assert from 'node:assert';
import { findExistingComment } from './comment.js';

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

  it('returns null for empty comments array', () => {
    const result = findExistingComment([]);
    assert.strictEqual(result, null);
  });

  it('identifies comment with marker at start', () => {
    const comments = [
      { id: 5, body: '## LLM Review Context\n_Posted by context-injector action_\n\nHello' },
    ];

    const existing = findExistingComment(comments);
    assert.strictEqual(existing?.id, 5);
  });
});
