// Renders one frame of the Hakai (破壊) energy sphere as ANSI-colored text lines.
const RESET = '\x1b[0m';
const PALETTE = ['\x1b[38;5;54m', '\x1b[38;5;92m', '\x1b[38;5;129m', '\x1b[38;5;177m', '\x1b[38;5;255m'];
const SHADES = [' ', '·', '░', '▒', '▓', '█'];
const RING_CHAR = '\x1b[1;38;5;255m*' + RESET;

// Deterministic pseudo-random value in [0, 1) so the flicker is reproducible.
function noise(x, y, frame) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + frame * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function cellAt(x, y, sphere) {
  // Terminal cells are about twice as tall as wide, so horizontal distance is halved.
  const dx = (x - sphere.cx) / 2;
  const dy = y - sphere.cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const jitter = noise(x, y, sphere.frame);

  if (dist > sphere.radius + 1) return ' ';
  if (dist > sphere.radius) return jitter > 0.6 ? RING_CHAR : ' ';

  const heat = 1 - dist / sphere.radius;
  const level = Math.min(SHADES.length - 1, Math.floor((heat * 0.75 + jitter * 0.35) * SHADES.length));
  if (level <= 0) return ' ';
  const color = PALETTE[Math.min(PALETTE.length - 1, Math.floor(heat * PALETTE.length))];
  return color + SHADES[level] + RESET;
}

// Keeps the end of the label (the part that names the item) within the line, after a 2-column indent.
function truncateLabel(label, cols) {
  const room = Math.max(cols - 2, 0);
  if (label.length <= room) return label;
  if (room === 0) return '';
  return '…' + label.slice(label.length - (room - 1));
}

function formatElapsed(elapsedMs) {
  if (elapsedMs < 1000) return `${Math.round(elapsedMs)}ms`;
  return `${(elapsedMs / 1000).toFixed(1)}s`;
}

function formatRate(rate) {
  const value = Math.max(0, rate);
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k/s`;
  return `${value.toFixed(1)}/s`;
}

function statsSuffix({ elapsedMs, rate }) {
  const parts = [];
  if (Number.isFinite(elapsedMs)) parts.push(formatElapsed(Math.max(0, elapsedMs)));
  if (Number.isFinite(rate)) parts.push(formatRate(rate));
  return parts.length ? ` · ${parts.join(' · ')}` : '';
}

function renderFrame({ frame, cols, rows, progress, label, count, elapsedMs, rate }) {
  const sphereRows = Math.max(rows - 2, 1);
  const maxRadius = Math.max(Math.floor(Math.min((sphereRows - 1) / 2, cols / 4)), 1);
  const pulse = 1 + 0.08 * Math.sin(frame / 3);
  const sphere = {
    cx: Math.floor(cols / 2),
    cy: Math.floor((sphereRows - 1) / 2),
    radius: maxRadius * (0.3 + 0.7 * progress) * pulse,
    frame,
  };

  const lines = [];
  for (let y = 0; y < sphereRows; y++) {
    let line = '';
    for (let x = 0; x < cols; x++) line += cellAt(x, y, sphere);
    lines.push(line);
  }

  const suffix = statsSuffix({ elapsedMs, rate });
  const status = `${PALETTE[4]}破壊 HAKAI${RESET} — ${count} destruído(s)${suffix}`;
  const target = truncateLabel(label, cols);
  const indent = target ? '  ' : '';
  lines.push(status, `${indent}${target}`);
  return lines;
}

module.exports = { renderFrame };
