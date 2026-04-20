// Simple glob matching (supports * only, no ** or ?)
export function matchesGlob(filepath, pattern) {
  if (pattern === filepath) return true;
  const regex = new RegExp(
    '^' + pattern.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'
  );
  return regex.test(filepath);
}

export function changeSize(file) {
  return (file.additions ?? 0) + (file.deletions ?? 0);
}

export function sortByChangeSize(files) {
  return [...files].sort((a, b) => changeSize(b) - changeSize(a));
}

export function filterFiles(files, patterns) {
  if (!patterns || patterns.length === 0) return files;
  return files.filter(file =>
    !patterns.some(pattern => matchesGlob(file.filename, pattern))
  );
}

export function summarizeFile(file) {
  return {
    filename: file.filename,
    status: file.status,
    additions: file.additions ?? 0,
    deletions: file.deletions ?? 0,
    patch: file.patch ?? '',
    changeSize: changeSize(file),
  };
}

export async function fetchChangedFiles(octokit, prNumber, owner, repo) {
  const { data: files } = await octokit.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: prNumber,
    per_page: 100,
  });
  return files.map(summarizeFile);
}
