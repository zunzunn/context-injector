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
