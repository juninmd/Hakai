const { test } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
// npm is a .cmd file on Windows, which only starts through a shell.
const npm = (args, cwd) => execFileSync('npm', args, { cwd, encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'ignore'] });

test('the npm package holds the program and nothing else', () => {
  const [{ files }] = JSON.parse(npm(['pack', '--dry-run', '--json'], root));
  const extra = files.map((file) => file.path).filter((name) => !/^(app\.js|src\/.+\.js|package\.json|README\.md|LICENSE)$/.test(name));
  assert.deepStrictEqual(extra, []);
});

test('the packed program runs by itself', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'hakai-pack-'));
  try {
    const [{ filename }] = JSON.parse(npm(['pack', '--json', '--pack-destination', temp], root));
    execFileSync('tar', ['-xzf', filename], { cwd: temp });
    const target = path.join(temp, 'alvo');
    fs.mkdirSync(path.join(target, 'a'), { recursive: true });
    fs.writeFileSync(path.join(target, 'a', 'b.txt'), 'x');
    const output = execFileSync(process.execPath, [path.join(temp, 'package', 'app.js'), target], { cwd: temp, encoding: 'utf8' });
    assert.match(output, /Exclusão concluída/);
    assert.ok(!fs.existsSync(target));
    assert.ok(fs.existsSync(path.join(temp, 'package', 'app.js')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
