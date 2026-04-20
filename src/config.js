import * as core from '@actions/core';

export function getConfig() {
  return {
    token: core.getInput('github_token'),
    githubAppId: core.getInput('github_app_id') || null,
    githubAppPrivateKey: core.getInput('github_app_private_key') || null,
    maxFiles: (() => {
      const parsed = parseInt(core.getInput('max_files') || '10', 10);
      return isNaN(parsed) ? 10 : parsed;
    })(),
    excludePatterns: (core.getInput('exclude_patterns') || 'package-lock.json,*.min.js,*.map')
      .split(',')
      .map(p => p.trim())
      .filter(Boolean),
  };
}