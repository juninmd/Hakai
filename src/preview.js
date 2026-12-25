// Read-only walk behind --dry-run: counts what a run would delete, without renaming or removing anything.
const fs = require('fs');
const path = require('path');

const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

function formatBytes(bytes) {
  let value = bytes;
  let unit = 0;
  // 999.95 and up would print as "1000.0": move to the next unit instead.
  while (value >= 999.95 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${UNITS[unit]}`;
}

function preview(root, { top = 10 } = {}) {
  const totals = { files: 0, dirs: 0, bytes: 0, largest: [], errors: [] };

  function visit(entry, shown = entry) {
    try {
      // lstat like the deleter: a link counts as one item and what it points to is left out.
      const stat = fs.lstatSync(entry);
      if (stat.isDirectory()) {
        totals.dirs += 1;
        visitChildren(entry, shown);
        return;
      }
      totals.files += 1;
      totals.bytes += stat.size;
      totals.largest.push({ path: shown, bytes: stat.size });
      if (totals.largest.length > top * 50) keepLargest();
    } catch (e) {
      totals.errors.push(`${e.code || 'ERRO'}: não consegui ler ${shown}`);
    }
  }

  // Steps into each folder instead of building one long path: past the system limit (4096 characters on
  // Linux) a full path fails, and such trees are what Hakai is for. Node lifts that limit on Windows itself.
  function visitChildren(dir, shown) {
    if (process.platform === 'win32') {
      for (const name of fs.readdirSync(dir)) visit(path.join(dir, name), path.join(shown, name));
      return;
    }
    process.chdir(dir);
    try {
      for (const name of fs.readdirSync('.')) visit(name, path.join(shown, name));
    } finally {
      process.chdir('..');
    }
  }

  // Trimmed as it goes, so a huge tree does not keep every path in memory.
  function keepLargest() {
    totals.largest = totals.largest.sort((a, b) => b.bytes - a.bytes).slice(0, top);
  }

  const start = process.cwd();
  visit(root);
  process.chdir(start);
  keepLargest();
  return totals;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function describe(target, { files, dirs, bytes, largest }) {
  const lines = [`[HAKAI] Simulação: ${target}`,
    `  ${plural(files, 'arquivo', 'arquivos')}, ${plural(dirs, 'pasta', 'pastas')}, ${formatBytes(bytes)}`];
  if (largest.length) {
    lines.push('  Maiores arquivos:');
    for (const item of largest) lines.push(`  ${formatBytes(item.bytes).padStart(10)}  ${item.path}`);
  }
  lines.push('Nada foi apagado.');
  return lines.join('\n');
}

module.exports = { preview, describe, formatBytes };
