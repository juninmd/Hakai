// Draws the Hakai animation on a terminal stream; becomes a plain logger when the stream is not a TTY.
const { renderFrame } = require('./hakaiFrame');

const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';
// The alternate screen keeps what was on the terminal; leaving it brings that back.
const ENTER_SCREEN = '\x1b[?1049h';
const LEAVE_SCREEN = '\x1b[?1049l';
const HOME = '\x1b[H';
const EOL = '\x1b[K';
const PROGRESS_HALF_LIFE = 40;

function createAnimator({ stream, fps = 30, now = Date.now }) {
  const enabled = Boolean(stream.isTTY);
  const frameMs = 1000 / fps;
  let count = 0;
  let frame = 0;
  let lastDraw = -Infinity;
  let startedAt = null;
  let onScreen = false;

  const restore = () => {
    if (!onScreen) return;
    onScreen = false;
    stream.write(LEAVE_SCREEN + SHOW_CURSOR);
  };

  const elapsedMs = () => {
    if (startedAt === null) return 0;
    return Math.max(0, now() - startedAt);
  };

  const draw = (progress, label) => {
    const elapsed = elapsedMs();
    const seconds = elapsed / 1000;
    const lines = renderFrame({
      frame,
      cols: stream.columns || 80,
      rows: stream.rows || 24,
      progress,
      label,
      count,
      elapsedMs: elapsed,
      rate: seconds > 0 ? count / seconds : 0,
    });
    stream.write(HOME + lines.join(EOL + '\n') + EOL);
  };

  return {
    start() {
      startedAt = now();
      if (!enabled) return;
      onScreen = true;
      stream.write(ENTER_SCREEN + HIDE_CURSOR);
      process.on('exit', restore);
    },
    step(label, amount = 1) {
      count += amount;
      if (startedAt === null) startedAt = now();
      if (!enabled) return;
      const current = now();
      if (current - lastDraw < frameMs) return;
      lastDraw = current;
      frame += 1;
      draw(count / (count + PROGRESS_HALF_LIFE), label);
    },
    finish(message) {
      if (startedAt === null) startedAt = now();
      if (enabled) {
        draw(1, message);
        restore();
      }
      stream.write(message + '\n');
      return count;
    },
    abort() {
      restore();
      return count;
    },
  };
}

module.exports = { createAnimator };
