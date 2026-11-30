// Pure helpers (no vscode import) so test.js can run them under plain node.

// git --progress lines, e.g. "Writing objects:  45% (9/20), 1.20 MiB | 500.00 KiB/s"
const PCT = /^(?:remote: )?([A-Za-z][A-Za-z ]*?):\s+(\d+)% \((\d+)\/(\d+)\)(?:, (.+))?$/;

function parseProgress(line) {
  const m = PCT.exec(line.trim().replace(/, done\.$/, ''));
  if (!m) return null;
  const [, phase, pct, done, total, extra] = m;
  const rate = extra && extra.includes('|') ? extra.split('|')[1].trim() : undefined;
  return { phase, pct: +pct, done: +done, total: +total, rate };
}

// Remaining time for the current phase, from how fast its percentage has moved.
function phaseEta(phaseElapsedMs, pct) {
  return pct > 0 && pct < 100 ? (phaseElapsedMs * (100 - pct)) / pct : null;
}

function median(xs) {
  if (!xs || !xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

function fmt(ms) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`;
}

// 10-cell text bar for the status bar, e.g. 45 -> "▰▰▰▰▱▱▱▱▱▱"
function textBar(pct, cells = 10) {
  const filled = Math.max(0, Math.min(cells, Math.floor((pct / 100) * cells)));
  return '▰'.repeat(filled) + '▱'.repeat(cells - filled);
}

module.exports = { parseProgress, phaseEta, median, fmt, textBar };
