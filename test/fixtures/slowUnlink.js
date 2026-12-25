// Preload for cli tests: 10 ms per file, so that a signal always arrives in the middle of the deletion.
const fs = require('fs');
const original = fs.unlinkSync;
fs.unlinkSync = (target, ...rest) => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
  return original(target, ...rest);
};
