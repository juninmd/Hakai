const test = require('node:test');
const assert = require('node:assert');
const { createAnimator } = require('../src/animator');

function fakeStream(isTTY) {
  return {
    isTTY,
    columns: 40,
    rows: 10,
    chunks: [],
    write(text) {
      this.chunks.push(text);
      return true;
    },
  };
}

test('non-TTY stream receives only the final message', () => {
  const stream = fakeStream(false);
  const animator = createAnimator({ stream });
  animator.start();
  animator.step('a');
  animator.step('b');
  const total = animator.finish('done');
  assert.deepStrictEqual(stream.chunks, ['done\n']);
  assert.strictEqual(total, 2);
});

test('TTY stream draws frames throttled by the clock', () => {
  const stream = fakeStream(true);
  let clock = 0;
  const animator = createAnimator({ stream, fps: 10, now: () => clock });
  animator.start();
  const before = stream.chunks.length;
  clock = 1000;
  animator.step('a');
  clock = 1010;
  animator.step('b');
  clock = 1200;
  animator.step('c');
  assert.strictEqual(stream.chunks.length - before, 2);
});

test('TTY frames show elapsed time and deletion rate from the clock', () => {
  const stream = fakeStream(true);
  let clock = 0;
  const animator = createAnimator({ stream, fps: 10, now: () => clock });
  animator.start();
  clock = 2000;
  animator.step('a');
  clock = 4000;
  animator.step('b');
  const frame = stream.chunks[stream.chunks.length - 1];
  assert.match(frame, /2 destruído\(s\) · 4\.0s · 0\.5\/s/);
});

test('TTY finish includes final telemetry and clamps a backwards clock', () => {
  const stream = fakeStream(true);
  let clock = 5000;
  const animator = createAnimator({ stream, fps: 10, now: () => clock });
  animator.start();
  animator.step('a');
  clock = 1000;
  animator.finish('done');
  const frame = stream.chunks[stream.chunks.length - 3];
  assert.match(frame, /1 destruído\(s\) · 0ms · 0\.0\/s/);
});

test('start on TTY uses the alternate screen, so what was on the terminal is not erased', () => {
  const stream = fakeStream(true);
  createAnimator({ stream }).start();
  assert.strictEqual(stream.chunks[0], '\x1b[?1049h\x1b[?25l');
  assert.doesNotMatch(stream.chunks.join(''), /\x1b\[2J/);
});

test('abort restores the terminal once and draws nothing more', () => {
  const stream = fakeStream(true);
  const animator = createAnimator({ stream });
  animator.start();
  animator.step('a', 5);
  const before = stream.chunks.length;
  assert.strictEqual(animator.abort(), 5);
  animator.abort();
  assert.deepStrictEqual(stream.chunks.slice(before), ['\x1b[?1049l\x1b[?25h']);
});

test('finish on TTY draws a final frame and leaves the screen before the message', () => {
  const stream = fakeStream(true);
  const animator = createAnimator({ stream });
  animator.start();
  animator.finish('bye');
  const last = stream.chunks.slice(-3);
  assert.match(last[0], /HAKAI/);
  assert.strictEqual(last[1], '\x1b[?1049l\x1b[?25h');
  assert.strictEqual(last[2], 'bye\n');
});
