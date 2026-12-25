const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { version } = require('../package.json');
const { preview, formatBytes } = require('../src/preview');
const { createDeleter } = require('../src/deleter');

const APP = path.join(__dirname, '..', 'app.js');
const run = (...args) => spawnSync(process.execPath, [APP, ...args], { encoding: 'utf8' });

function tree(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'hakai-opt-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const dir = path.join(base, 'node_modules');
  fs.mkdirSync(path.join(dir, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'pequeno.txt'), 'abc');
  fs.writeFileSync(path.join(dir, 'sub', 'grande.bin'), Buffer.alloc(2048));
  return { base, dir };
}

test('--help and --version answer with exit 0', () => {
  for (const flag of ['-h', '--help']) {
    const res = run(flag);
    assert.strictEqual(res.status, 0);
    assert.match(res.stdout, /--dry-run/);
  }
  assert.strictEqual(run('--version').stdout.trim(), version);
});

test('--dry-run counts everything and leaves the tree as it was, before or after the path', (t) => {
  const { dir } = tree(t);
  for (const args of [[dir, '--dry-run'], ['-n', dir]]) {
    const res = run(...args);
    assert.strictEqual(res.status, 0, res.stderr);
    assert.match(res.stdout, /2 arquivos, 2 pastas, 2\.0 KB/);
    assert.match(res.stdout, /Nada foi apagado/);
    assert.ok(res.stdout.indexOf('grande.bin') < res.stdout.indexOf('pequeno.txt'));
    assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['pequeno.txt', 'sub']);
  }
});

test('--dry-run does not follow links', { skip: process.platform === 'win32' }, (t) => {
  const { base, dir } = tree(t);
  const link = path.join(base, 'link');
  fs.symlinkSync(dir, link, 'dir');
  const totals = preview(link);
  assert.strictEqual(totals.files, 1);
  assert.strictEqual(totals.dirs, 0);
});

test('a mistyped option deletes nothing', (t) => {
  const { dir } = tree(t);
  const res = run(dir, '--dryrun');
  assert.strictEqual(res.status, 2);
  assert.match(res.stderr, /Opção desconhecida: --dryrun/);
  assert.ok(fs.existsSync(path.join(dir, 'pequeno.txt')));
});

test('keeps only the largest files of a big folder', (t) => {
  const { dir } = tree(t);
  for (let i = 0; i < 130; i++) fs.writeFileSync(path.join(dir, `f${i}`), 'x'.repeat(i));
  const { files, largest } = preview(dir, { top: 2 });
  assert.strictEqual(files, 132);
  assert.deepStrictEqual(largest.map((l) => l.bytes), [2048, 129]);
});

test('formats sizes', () => {
  assert.deepStrictEqual([0, 512, 1024, 1023.99 * 1024, 5 * 1024 ** 3].map(formatBytes), ['0 B', '512 B', '1.0 KB', '1.0 MB', '5.0 GB']);
});

test('--dry-run reaches past the path length limit, like a real run', { skip: process.platform === 'win32' }, (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'hakai-fundo-'));
  const start = process.cwd();
  t.after(() => createDeleter({ root: base, reporter: { onDelete() {}, onError() {} } }).run());
  const depth = 30;
  try {
    process.chdir(base);
    for (let i = 0; i < depth; i += 1) {
      fs.mkdirSync('n'.repeat(200));
      process.chdir('n'.repeat(200));
    }
    fs.writeFileSync('fim.txt', 'abc');
  } finally {
    process.chdir(start);
  }
  const totals = preview(base);
  assert.deepStrictEqual([totals.files, totals.dirs, totals.bytes, totals.errors], [1, depth + 1, 3, []]);
  assert.strictEqual(process.cwd(), start);
});
