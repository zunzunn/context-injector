import * as core from '@actions/core';

export function getConfig() {
  return {
    token: core.getInput('github_token'),
    githubAppId: core.getInput('github_app_id') || null,
    githubAppPrivateKey: core.getInput('github_app_private_key') || null,
    maxFiles: parseInt(core.getInput('max_files') || '10', 10),
    excludePatterns: (core.getInput('exclude_patterns') || 'package-lock.json,*.min.js,*.map')
      .split(',')
      .map(p => p.trim())
      .filter(Boolean),
  };
}