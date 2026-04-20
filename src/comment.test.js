import { describe, it } from 'node:test';
import assert from 'node:assert';
import { findExistingComment, postComment } from './comment.js';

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

  it('postComment creates new comment when none exists', async () => {
    let calledMethod = null;
    const mockOctokit = {
      rest: {
        issues: {
          listComments: async () => ({
            data: [],
          }),
          createComment: async ({ owner, repo, issue_number, body }) => {
            calledMethod = 'createComment';
            assert.strictEqual(owner, 'myorg');
            assert.strictEqual(repo, 'myrepo');
            assert.strictEqual(issue_number, 42);
            assert.ok(body.includes('LLM Review Context'));
            return { data: { id: 999 } };
          },
        },
      },
    };

    const result = await postComment(mockOctokit, 'myorg', 'myrepo', 42, '## LLM Review Context\n_test_');

    assert.strictEqual(result.action, 'created');
    assert.strictEqual(result.commentId, 999);
    assert.strictEqual(calledMethod, 'createComment');
  });

  it('postComment updates existing comment when one exists', async () => {
    const existingComment = {
      id: 123,
      body: '## LLM Review Context\n_Posted by context-injector action_\n_old content',
    };

    let calledMethod = null;
    const mockOctokit = {
      rest: {
        issues: {
          listComments: async () => ({ data: [existingComment] }),
          updateComment: async ({ owner, repo, comment_id, body }) => {
            calledMethod = 'updateComment';
            assert.strictEqual(owner, 'myorg');
            assert.strictEqual(repo, 'myrepo');
            assert.strictEqual(comment_id, 123);
            assert.ok(body.includes('LLM Review Context'));
          },
        },
      },
    };

    const result = await postComment(mockOctokit, 'myorg', 'myrepo', 42, '## LLM Review Context\n_new content_');

    assert.strictEqual(result.action, 'updated');
    assert.strictEqual(result.commentId, 123);
    assert.strictEqual(calledMethod, 'updateComment');
  });
});
