const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { protectedReason } = require('../src/guard');

const APP = path.join(__dirname, '..', 'app.js');

function sandbox(t) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hakai-guard-')));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const home = path.join(base, 'casa', 'ana');
  const cwd = path.join(base, 'projetos', 'app');
  fs.mkdirSync(path.join(cwd, 'node_modules'), { recursive: true });
  fs.mkdirSync(path.join(home, 'lixo'), { recursive: true });
  return { base, home, cwd };
}

test('refuses the disk root and system folders', (t) => {
  const where = sandbox(t);
  assert.match(protectedReason(path.parse(process.cwd()).root, where), /raiz do disco/);
  assert.match(protectedReason('C:\\Windows', { ...where, env: { SystemRoot: 'C:\\Windows' } }), /pasta do sistema/);
  if (process.platform !== 'win32') assert.match(protectedReason('/etc/', where), /pasta do sistema/);
});

test('refuses the home folder, the current folder and everything above them', (t) => {
  const where = sandbox(t);
  assert.match(protectedReason(where.home, where), /pasta pessoal/);
  assert.match(protectedReason(path.dirname(where.home), where), /pasta pessoal/);
  assert.match(protectedReason(where.cwd, where), /pasta em que você está/);
  assert.match(protectedReason(path.join(where.cwd, '..'), where), /pasta em que você está/);
});

test('accepts what lives inside them and folders that only share a prefix', (t) => {
  const where = sandbox(t);
  for (const ok of [
    path.join(where.cwd, 'node_modules'),
    path.join(where.home, 'lixo'),
    where.cwd + '-antigo',
    path.join(where.base, 'nao-existe'),
  ]) assert.strictEqual(protectedReason(ok, where), null, ok);
});

test('sees through a link in the path, but lets the link itself go', { skip: process.platform === 'win32' }, (t) => {
  const where = sandbox(t);
  const link = path.join(where.base, 'atalho');
  fs.symlinkSync(path.dirname(where.home), link, 'dir');
  assert.match(protectedReason(path.join(link, 'ana'), where), /pasta pessoal/);
  assert.strictEqual(protectedReason(link, where), null);
});

test('protects both ends when the home itself is a link', { skip: process.platform === 'win32' }, (t) => {
  const where = sandbox(t);
  const home = path.join(where.base, 'ana');
  fs.symlinkSync(where.home, home, 'dir');
  assert.match(protectedReason(where.home, { ...where, home }), /pasta pessoal/);
  assert.match(protectedReason(home, { ...where, home }), /pasta pessoal/);
});

test('refuses system folders behind a link and above another one', { skip: process.platform !== 'linux' }, (t) => {
  const where = sandbox(t);
  for (const dir of ['/bin', '/usr', '/usr/bin', '/usr/lib', '/usr/local', '/var', '/var/lib']) {
    assert.match(protectedReason(dir, where), /pasta do sistema/, dir);
  }
  assert.strictEqual(protectedReason('/var/lib/meu-app', where), null);
  assert.strictEqual(protectedReason('/usr/local/minha-pasta', where), null);
});

test('the CLI refuses with exit 2 and leaves the files alone', (t) => {
  const { cwd, home } = sandbox(t);
  fs.writeFileSync(path.join(cwd, 'a.txt'), 'a');
  const res = spawnSync(process.execPath, [APP, '..'], { cwd, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
  assert.strictEqual(res.status, 2);
  assert.match(res.stderr, /Recusado: \.\. contém a pasta em que você está/);
  assert.ok(fs.existsSync(path.join(cwd, 'a.txt')));
});
