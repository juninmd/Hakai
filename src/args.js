// Reads the command line. A flag is never taken for a path, so a typo in one cannot start a deletion.
const FLAGS = {
  '-h': 'help', '--help': 'help',
  '-v': 'version', '--version': 'version',
  '-n': 'dryRun', '--dry-run': 'dryRun',
};

const HELP = `Uso: hakai "<caminho>" [opções]

Apaga uma pasta ou arquivo para sempre, sem lixeira e sem perguntar.

Opções:
  -n, --dry-run   mostra o que seria apagado e não apaga nada
  -h, --help      mostra esta ajuda
  -v, --version   mostra a versão

Se o nome começa com "-", escreva o caminho assim: hakai "./-pasta"

Códigos de saída: 0 apagou, 1 não existe ou ficou incompleto, 2 uso incorreto`;

function parseArgs(argv) {
  const options = { help: false, version: false, dryRun: false, paths: [], unknown: null };
  for (const arg of argv) {
    if (Object.hasOwn(FLAGS, arg)) options[FLAGS[arg]] = true;
    else if (arg.startsWith('-')) options.unknown ??= arg;
    else options.paths.push(arg);
  }
  return options;
}

module.exports = { parseArgs, HELP };
