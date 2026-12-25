// Times the deleter on a synthetic node_modules built in a temporary folder. Usage: node scripts/bench.js [rounds]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createDeleter } = require('../src/deleter');

const PACKAGES = 1000;
const FOLDERS = ['', 'lib', 'lib/util', 'test'];
const FILES = 5;

function buildTree(root) {
  for (let p = 0; p < PACKAGES; p++) {
    for (const folder of FOLDERS) {
      const dir = path.join(root, `pacote-${p}`, folder);
      fs.mkdirSync(dir, { recursive: true });
      for (let f = 0; f < FILES; f++) fs.writeFileSync(path.join(dir, `arquivo-${f}.js`), 'x');
    }
  }
}

const rounds = Number(process.argv[2]) || 5;
const times = [];
let items = 0;
for (let i = 0; i < rounds; i++) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'hakai-bench-'));
  try {
    const root = path.join(base, 'node_modules');
    buildTree(root);
    items = 0;
    const start = process.hrtime.bigint();
    createDeleter({ root, reporter: { onDelete: () => { items += 1; }, onError: console.error } }).run();
    times.push(Number(process.hrtime.bigint() - start) / 1e6);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
}
times.sort((a, b) => a - b);
console.log(`${items} itens, ${rounds} rodadas: mediana ${times[Math.floor(rounds / 2)].toFixed(0)} ms (menor ${times[0].toFixed(0)}, maior ${times[rounds - 1].toFixed(0)})`);
