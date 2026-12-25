// Removes a file or directory tree. Only folders whose path got long are renamed to a short sibling first.
// Reads the entry type without following links, so symlinks are unlinked, never followed (following would delete the link target's contents).
const fs = require('fs');
const path = require('path');

// Windows refuses folder paths above 248 characters: shorten before that, leaving room for the file names.
const MAX_FOLDER_PATH = 200;

// Trailing separators make lstat follow symlinks (and rename the link target), so strip them.
function normalizeRoot(root) {
  const pathRoot = path.parse(root).root;
  let end = root.length;
  while (end > pathRoot.length && (root[end - 1] === '/' || root[end - 1] === '\\')) end -= 1;
  return root.slice(0, end) || root;
}

function createDeleter({ root, reporter }) {
  const normalizedRoot = normalizeRoot(String(root));
  // Absolute base: for "." or ".." the short names must still land beside the root, not inside it.
  const base = path.resolve(normalizedRoot);
  let folderCounter = 0;

  // Never reuse a name that already exists beside the root: rename would clobber it or fail.
  function nextShortPath() {
    let candidate;
    do {
      folderCounter += 1;
      candidate = base + folderCounter;
    } while (isTaken(candidate));
    return candidate;
  }

  function isTaken(p) {
    try {
      fs.lstatSync(p);
      return true;
    } catch {
      return false;
    }
  }

  // Renaming every folder would double the work and, if the run is interrupted, leave them scattered beside the root.
  function shorten(dirPath) {
    if (dirPath.length <= MAX_FOLDER_PATH) return dirPath;
    const shortPath = nextShortPath();
    try {
      fs.renameSync(dirPath, shortPath);
      return shortPath;
    } catch {
      return dirPath; // read-only parent or another disk: the long path may still work
    }
  }

  // Put what could not be deleted back where the user expects it, not in a sibling like "alvo3".
  function restore(shortPath, dirPath, shownPath, error) {
    try {
      if (shortPath !== dirPath) fs.renameSync(shortPath, dirPath);
      error.message += ` (mantido em: ${shownPath})`;
    } catch {
      error.message += ` (origem: ${shownPath}, atual: ${shortPath})`;
    }
  }

  // shownPath is where the user sees the folder; dirPath may be a shortened sibling while deleting.
  function removeDir(dirPath, shownPath = dirPath) {
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const child = dirPath + '/' + entry.name;
      const shownChild = shownPath + '/' + entry.name;
      try {
        if (!entry.isDirectory()) {
          fs.unlinkSync(child);
          reporter.onDelete(shownChild);
          continue;
        }
        const shortPath = shorten(child);
        try {
          removeDir(shortPath, shownChild);
        } catch (e) {
          restore(shortPath, child, shownChild, e);
          throw e;
        }
      } catch (e) {
        reporter.onError(e.message);
      }
    }
    fs.rmdirSync(dirPath);
    reporter.onDelete(shownPath);
  }

  return {
    run() {
      if (!fs.lstatSync(normalizedRoot).isDirectory()) {
        fs.unlinkSync(normalizedRoot);
        reporter.onDelete(normalizedRoot);
        return;
      }
      removeDir(base, normalizedRoot);
    },
  };
}

module.exports = { createDeleter, normalizeRoot };
