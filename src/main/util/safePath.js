const path = require('node:path');

/**
 * Resolve `relative` inside `root` and refuse anything that escapes it.
 *
 * Used by the pet:// and app:// protocol handlers, which turn URLs into file
 * reads - without this guard a crafted URL could read arbitrary files.
 *
 * Leading separators are stripped first (a URL pathname always starts with
 * "/", and that must mean "relative to the pack", not "the drive root"). Any
 * ".." left after that is resolved and then rejected, rather than quietly
 * rewritten, so a caller can tell a bad request from a good one.
 *
 * @param {string} root absolute directory the result must stay inside
 * @param {string} relative untrusted path fragment (e.g. a URL pathname)
 * @returns {string|null} absolute path, or null when the path escapes `root`
 */
function resolveInside(root, relative) {
  if (typeof relative !== 'string') return null;

  const rootResolved = path.resolve(root);
  const trimmed = relative.replace(/^[/\\]+/, '');
  const target = path.resolve(rootResolved, trimmed);

  const prefix = rootResolved.endsWith(path.sep) ? rootResolved : rootResolved + path.sep;
  if (target !== rootResolved && !target.startsWith(prefix)) return null;
  return target;
}

module.exports = { resolveInside };
