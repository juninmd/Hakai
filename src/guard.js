// Refuses targets whose loss is never what the user meant: a typo or an empty variable can resolve to them.
const fs = require('fs');
const os = require('os');
const path = require('path');

const SYSTEM_DIRS = ['/bin', '/boot', '/dev', '/etc', '/lib', '/lib64', '/opt', '/proc', '/root', '/run', '/sbin',
  '/sys', '/usr/bin', '/usr/lib', '/usr/local', '/usr/sbin', '/usr/share', '/var/lib', '/var/log',
  '/Applications', '/Library', '/System', '/Users', '/home'];

// macOS and Windows disks ignore case by default, so "/users/ana" is the same folder as "/Users/ana".
const foldCase = process.platform === 'win32' || process.platform === 'darwin';
const key = (p) => (foldCase ? p.toLowerCase() : p);

// Real path of the entry itself: links in its parents are followed, but not the entry, which Hakai only unlinks.
function realEntry(target) {
  const full = path.resolve(target);
  try {
    return path.join(fs.realpathSync(path.dirname(full)), path.basename(full));
  } catch {
    return full;
  }
}

const isSameOrInside = (parent, child) => {
  const relative = path.relative(key(parent), key(child));
  return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative));
};

// A protected folder can itself be a link (/bin -> usr/bin, a home moved to another disk): guard both ends.
function bothEnds(getDir) {
  try {
    const dir = getDir();
    return fs.existsSync(dir) ? [realEntry(dir), fs.realpathSync(dir)] : [realEntry(dir)];
  } catch {
    return []; // no home or a current folder that was deleted: nothing to protect there
  }
}

/** Why the target must not be deleted, or null when it is fine. */
function protectedReason(target, { cwd, home, env = process.env } = {}) {
  const entry = realEntry(target);
  const holds = (getDir) => bothEnds(getDir).some((dir) => isSameOrInside(entry, dir));
  if (entry === path.parse(entry).root) return 'é a raiz do disco';
  if (holds(() => home ?? os.homedir())) return 'contém a sua pasta pessoal';
  if (holds(() => cwd ?? process.cwd())) return 'contém a pasta em que você está';
  const system = [...SYSTEM_DIRS, env.SystemRoot, env.ProgramFiles, env['ProgramFiles(x86)']].filter(Boolean);
  if (system.some((dir) => holds(() => dir))) return 'é uma pasta do sistema';
  return null;
}

module.exports = { protectedReason };
