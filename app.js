#!/usr/bin/env node
const fs = require('fs');
const { version } = require('./package.json');
const { parseArgs, HELP } = require('./src/args');
const { preview, describe } = require('./src/preview');
const { createDeleter, normalizeRoot } = require('./src/deleter');
const { createAnimator } = require('./src/animator');
const { protectedReason } = require('./src/guard');

const options = parseArgs(process.argv.slice(2));
if (options.help || options.version) {
  console.log(options.help ? HELP : version);
  process.exit(0);
}
if (options.unknown) {
  console.error('[HAKAI] Opção desconhecida: ' + options.unknown + '. Veja as opções com `hakai --help`.');
  process.exit(2);
}
const target = options.paths[0];
if (!target) {
  console.error('[HAKAI] Utilize `$ hakai "<caminho>"` (Não se esqueça das aspas)');
  process.exit(2);
}
// Extra args mean an unquoted path with spaces; deleting only the first piece would be silent data loss.
if (options.paths.length > 1) {
  console.error('[HAKAI] Argumentos demais (' + options.paths.length + '). Se o caminho tem espaços, use aspas: hakai "<caminho>"');
  process.exit(2);
}
// lstat, not existsSync: a dangling symlink is a real entry that existsSync reports as missing
const normalizedTarget = normalizeRoot(target);
if (!fs.lstatSync(normalizedTarget, { throwIfNoEntry: false })) {
  console.error('[HAKAI] O caminho ' + target + ' não existe.');
  process.exit(1);
}
const reason = protectedReason(normalizedTarget);
if (reason) {
  console.error('[HAKAI] Recusado: ' + target + ' ' + reason + '. Nada foi apagado.');
  process.exit(2);
}

if (options.dryRun) {
  const totals = preview(normalizedTarget);
  console.log(describe(target, totals));
  totals.errors.forEach((message) => console.error(message));
  process.exit(totals.errors.length ? 1 : 0);
}

const animator = createAnimator({ stream: process.stdout });
const errors = [];
const reporter = {
  onDelete: (path) => animator.step(path),
  onError: (message) => errors.push(message),
};

animator.start();
try {
  createDeleter({ root: target, reporter }).run();
} catch (e) {
  errors.push(e.message);
}
animator.finish(errors.length
  ? '[HAKAI] Exclusão incompleta: ' + target + ' (' + errors.length + ' erro(s))'
  : '[HAKAI] Exclusão concluída: ' + target);
errors.forEach((message) => console.error(message));
if (errors.length) process.exitCode = 1;
