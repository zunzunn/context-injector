import * as core from '@actions/core';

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
    // Create new comment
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
