#!/usr/bin/env node
const fs = require('fs');
const { createDeleter, normalizeRoot } = require('./src/deleter');
const { createAnimator } = require('./src/animator');
const { protectedReason } = require('./src/guard');

const target = process.argv[2];
if (!target) {
  console.error('[HAKAI] Utilize `$ hakai "<caminho>"` (Não se esqueça das aspas)');
  process.exit(2);
}
// Extra args mean an unquoted path with spaces; deleting only the first piece would be silent data loss.
if (process.argv.length > 3) {
  console.error('[HAKAI] Argumentos demais (' + (process.argv.length - 2) + '). Se o caminho tem espaços, use aspas: hakai "<caminho>"');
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
