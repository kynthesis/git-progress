const vscode = require('vscode');
const { spawn } = require('child_process');
const { parseProgress, phaseEta, median, fmt, textBar } = require('./progress');

// Git's trace line for a spawned process (hooks, gpg, lfs, ssh...), e.g. "trace: run_command: .husky/_/pre-commit"
const RUN_CMD = /trace: run_command: (.+)$/;
const TRACE = /^\d\d:\d\d:\d\d\.\d+ +\S+\.c:\d+ /; // any GIT_TRACE line: "23:41:24.830333 run-command.c:1604 ..."
const HISTORY = 10; // past durations kept per op per repo for the time-based ETA

const OPS = {
  commit: { title: 'Committing', done: 'Committed', icon: '$(check-all)', args: ['commit', '-F', '-'], needsMessage: true },
  pull: { title: 'Pulling', done: 'Pulled', icon: '$(cloud-download)', args: ['pull', '--progress'] },
  push: { title: 'Pushing', done: 'Pushed', icon: '$(cloud-upload)', args: ['push', '--progress'] },
};
// The phases that carry the bytes; earlier ones (Counting, Compressing) finish fast and would fill the bar early.
const HEAVY = /^(Writing|Receiving) objects$/;

function activate(context) {
  const out = vscode.window.createOutputChannel('Git Progress');
  context.subscriptions.push(out);
  let priority = 100;
  for (const op of Object.keys(OPS)) {
    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, priority--);
    item.text = OPS[op].icon;
    item.tooltip = `Git ${op} with progress`;
    item.command = `gitProgress.${op}`;
    item.show();
    context.subscriptions.push(item, vscode.commands.registerCommand(item.command, () => run(op, context, out, item)));
  }
}

async function run(op, context, out, item) {
  const { title, args, needsMessage, icon } = OPS[op];
  if (item.busy) return; // one run per op at a time
  item.busy = true;
  try {
    await runGit(op, context, out, item);
  } finally {
    item.busy = false;
    item.text = icon;
    item.tooltip = `Git ${op} with progress`;
  }
}

async function runGit(op, context, out, item) {
  const { title, args, needsMessage } = OPS[op];
  const git = vscode.extensions.getExtension('vscode.git').exports.getAPI(1);
  const repo = git.repositories.find((r) => r.ui.selected) || git.repositories[0];
  if (!repo) return vscode.window.showErrorMessage('No git repository open.');

  const message = needsMessage ? repo.inputBox.value.trim() : undefined;
  // Nothing staged or no message: hand off to the built-in commit so its smart-commit / message prompts still work.
  if (needsMessage && (!message || repo.state.indexChanges.length === 0)) {
    return vscode.commands.executeCommand('git.commit');
  }

  const cwd = repo.rootUri.fsPath;
  const key = `history:${op}:${cwd}`;
  const history = context.globalState.get(key, []);
  const expected = median(history);

  out.clear();
  out.appendLine(`$ git ${args.join(' ')}  (${cwd})`);
  if (expected) out.appendLine(`usual duration: ~${fmt(expected)} (median of last ${history.length})`);

  const start = Date.now();
  const code = await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title, cancellable: true },
    (progress, token) =>
      new Promise((resolve) => {
        let phase = 'starting git';
        let phaseStart = start;
        let git = null; // last parsed --progress line
        let last = '';
        let bar = 0;

        const report = () => {
          const now = Date.now();
          const elapsed = now - start;
          const parts = [fmt(elapsed)];
          let eta = null;
          if (git) {
            parts.push(`${git.phase} ${git.pct}% (${git.done}/${git.total})`);
            if (git.rate) parts.push(git.rate);
            eta = phaseEta(now - phaseStart, git.pct);
          } else {
            parts.push(phase);
            if (last) parts.push(last);
          }
          if (eta == null && expected) eta = Math.max(0, expected - elapsed);
          if (eta != null) parts.push(`ETA ${eta > 0 ? fmt(eta) : 'any moment'}`);

          // Bar only moves forward: git's % during the transfer phase, otherwise elapsed vs usual duration (capped).
          const target = git && HEAVY.test(git.phase) ? git.pct : expected ? Math.min(95, (elapsed / expected) * 100) : 0;
          const increment = target > bar ? target - bar : undefined;
          if (increment) bar = target;
          progress.report({ message: parts.join(' · '), increment });
          const pct = git ? git.pct : expected ? Math.round(bar) : null;
          const status = [title, pct != null ? `${textBar(pct)} ${pct}%` : fmt(elapsed)];
          if (eta != null) status.push(`ETA ${fmt(eta)}`);
          item.text = `$(sync~spin) ${status.join(' ')}`;
          item.tooltip = parts.join(' · ');
        };

        const child = spawn('git', args, {
          cwd,
          env: { ...process.env, GIT_TRACE: '1', GIT_TERMINAL_PROMPT: '0' },
        });

        const onData = (buf) => {
          // git redraws progress with \r, so split on it too
          for (const raw of buf.toString().split(/\r?\n|\r/)) {
            const line = raw.trimEnd();
            if (!line) continue;
            const m = RUN_CMD.exec(line);
            const p = !m && parseProgress(line);
            if (m) {
              phase = 'running ' + m[1];
              git = null;
              out.appendLine(`▶ ${m[1]}`);
            } else if (p) {
              if (!git || git.phase !== p.phase) phaseStart = Date.now();
              git = p;
              if (p.pct === 100) out.appendLine(line);
            } else if (!TRACE.test(line)) {
              last = line.length > 80 ? line.slice(0, 77) + '...' : line;
              out.appendLine(line);
            }
          }
          report();
        };
        child.stdout.on('data', onData);
        child.stderr.on('data', onData);

        const timer = setInterval(report, 1000);
        token.onCancellationRequested(() => {
          out.appendLine('✖ cancelled by user');
          child.kill();
        });
        child.on('error', (err) => {
          out.appendLine(String(err));
          clearInterval(timer);
          resolve(-1);
        });
        child.on('close', (c) => {
          clearInterval(timer);
          resolve(c);
        });

        if (message) child.stdin.end(message);
        else child.stdin.end();
        report();
      })
  );

  const took = Date.now() - start;
  out.appendLine(`— exit ${code} after ${fmt(took)}`);
  if (code === 0) {
    await context.globalState.update(key, [...history, took].slice(-HISTORY));
    if (needsMessage) repo.inputBox.value = '';
    await repo.status();
    vscode.window.showInformationMessage(`${OPS[op].done} in ${fmt(took)}.`);
  } else {
    const pick = await vscode.window.showErrorMessage(`git ${op} failed after ${fmt(took)} (exit ${code}).`, 'Show Output');
    if (pick) out.show();
  }
}

module.exports = { activate, deactivate() {} };
