// Deletes in a worker thread: the deletion is synchronous, and on the main thread it would keep Ctrl+C from being
// handled, leaving the terminal without a cursor. Progress goes out in batches, about one per animation frame.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { createDeleter } = require('./deleter');

const BATCH_MS = 30;
const emptyBatch = () => ({ deleted: 0, label: '', errors: [] });
let batch = emptyBatch();
let sentAt = 0;

function send(done) {
  parentPort.postMessage({ ...batch, done });
  batch = emptyBatch();
  sentAt = Date.now();
}

function deleteHere(root) {
  const reporter = {
    onDelete: (path) => {
      batch.deleted += 1;
      batch.label = path;
      if (Date.now() - sentAt >= BATCH_MS) send(false);
    },
    onError: (message) => batch.errors.push(message),
  };
  try {
    createDeleter({ root, reporter }).run();
  } catch (e) {
    batch.errors.push(e.message);
  }
  send(true);
}

if (!isMainThread && workerData && workerData.hakaiRoot !== undefined) deleteHere(workerData.hakaiRoot);

const startDeletion = (root) => new Worker(__filename, { workerData: { hakaiRoot: root } });

module.exports = { startDeletion };
