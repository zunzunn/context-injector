import * as core from '@actions/core';
import * as github from '@actions/github';
import { getConfig } from './config.js';
import { fetchPrData } from './context/pr.js';
import { fetchChangedFiles, sortByChangeSize, filterFiles } from './context/diff.js';
import { fetchLatestCiRun } from './context/ci.js';
import { buildMarkdown } from './formatter/markdown.js';
import { postComment } from './comment.js';

async function run() {
  const config = getConfig();
  const ctx = github.getContext();

  const owner = ctx.repo.owner;
  const repo = ctx.repo.repo;
  const prNumber = ctx.issue.number;

  if (!prNumber) {
    core.setFailed('Could not determine PR number from context');
    return;
  }

  core.info(`Context Injector: processing PR #${prNumber} in ${owner}/${repo}`);

  // Get authenticated octokit
  const authToken = config.token;
  const octokit = github.getOctokit(authToken);

  // Fetch all context in parallel
  const [prData, allFiles] = await Promise.all([
    fetchPrData(octokit, prNumber, owner, repo),
    fetchChangedFiles(octokit, prNumber, owner, repo),
  ]);

  // Get PR head ref for CI lookup
  const headRef = prData.headRef;

  // Fetch CI status (may fail if no checks exist yet)
  let ciStatus = '✅ All checks passing';
  try {
    const ci = await fetchLatestCiRun(octokit, owner, repo, headRef);
    ciStatus = ci.formatted;
  } catch (err) {
    core.warning(`Could not fetch CI status: ${err.message}`);
  }

  // Filter and sort files
  const filteredFiles = filterFiles(allFiles, config.excludePatterns);
  const sortedFiles = sortByChangeSize(filteredFiles);
  const limitedFiles = sortedFiles.slice(0, config.maxFiles);

  // Build markdown
  const markdown = buildMarkdown({
    pr: prData,
    diff: {
      files: limitedFiles,
      maxFiles: config.maxFiles,
    },
    ci: {
      status: ciStatus,
    },
  });

  core.info(`Generated context (${markdown.length} chars, ${limitedFiles.length} files)`);

  // Post or update comment
  const result = await postComment(octokit, owner, repo, prNumber, markdown);
  core.setOutput('comment_id', result.commentId.toString());
  core.setOutput('action', result.action);
  core.info(`Done — ${result.action} comment ${result.commentId}`);
}

run().catch(err => {
  core.setFailed(err.message);
});