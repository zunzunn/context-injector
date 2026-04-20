function formatTimestamp(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    });
  } catch {
    return isoString;
  }
}

export function formatPrSection(pr) {
  const timestamp = formatTimestamp(pr.updatedAt);
  const lines = [
    `### PR: **${pr.title}** by @${pr.author}`,
    `\`${pr.headRef} → ${pr.baseRef}\`${timestamp ? ` · ${timestamp}` : ''}\n`,
  ];

  if (pr.hasDescription && pr.body) {
    const bodyExcerpt = pr.body.length > 500 ? pr.body.slice(0, 500) + '...' : pr.body;
    lines.push(`\n> ${bodyExcerpt.replace(/\n/g, '\n> ')}`);
  }

  return lines.join('\n');
}

export function formatDiffSection(files, maxFiles = 10) {
  if (!files || files.length === 0) {
    return 'No Changed Files.';
  }

  const limited = files.slice(0, maxFiles);
  const header = `### Changed Files (${files.length} file${files.length !== 1 ? 's' : ''}, sorted by change size)\n`;

  const fileBlocks = limited.map(f => {
    const stats = `**${f.filename}** ` +
      `(\`+${f.additions}\`, \`-${f.deletions}\`)` +
      (f.status !== 'added' ? ` · ${f.status}` : '');
    const patch = f.patch
      ? `\n\`\`\`diff\n${f.patch}\n\`\`\``
      : '\n_(no patch available)_';
    return `${stats}${patch}`;
  });

  return header + fileBlocks.join('\n\n---\n');
}

export function formatCiSection(statusText) {
  return `### CI Status\n\n${statusText}\n`;
}

export function buildMarkdown({ pr, diff, ci }) {
  const sections = [
    '## LLM Review Context\n_Posted by context-injector action_',
    '\n---\n',
    formatPrSection(pr),
    '\n---\n',
    formatDiffSection(diff.files, diff.maxFiles),
    '\n---\n',
    formatCiSection(ci.status),
    '\n---\n',
    '*Tip: Paste this into your LLM for PR review context*',
  ];

  return sections.join('');
}
