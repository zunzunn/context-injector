export function extractFailingChecks(checkRuns) {
  return checkRuns.filter(run =>
    run.conclusion === 'failure' || run.conclusion === 'timed_out'
  );
}

export function formatFailures(failures) {
  if (failures.length === 0) {
    return '✅ All checks passing';
  }

  const lines = failures.map(f => {
    const output = f.output?.text ?? f.output?.summary ?? '';
    const truncated = output.length > 500
      ? output.slice(0, 500) + '\n... (truncated)'
      : output;
    return `**${f.name}**\n\`\`\`\n${truncated}\n\`\`\``;
  });

  return lines.join('\n\n');
}

export async function fetchLatestCiRun(octokit, owner, repo, ref) {
  const { data: checkRuns } = await octokit.rest.checks.listForRef({
    owner,
    repo,
    ref,
    per_page: 100,
  });

  return {
    failures: extractFailingChecks(checkRuns.check_runs ?? []),
    formatted: formatFailures(extractFailingChecks(checkRuns.check_runs ?? [])),
  };
}
