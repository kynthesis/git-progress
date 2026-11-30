# Git Progress

[![Version](https://img.shields.io/visual-studio-marketplace/v/noirmoon.git-progress)](https://marketplace.visualstudio.com/items?itemName=noirmoon.git-progress)
[![Installs](https://img.shields.io/visual-studio-marketplace/i/noirmoon.git-progress)](https://marketplace.visualstudio.com/items?itemName=noirmoon.git-progress)

**[Install from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=noirmoon.git-progress)**

Commit, pull and push with live progress in VS Code. This matters most when a commit or push takes a long time.

```
14s · Writing objects 45% (812/1804) · 2.10 MiB/s · ETA 17s
```

## Why I built this

Commits, pulls and pushes in VS Code would sometimes hang on me, and I couldn't tell whether a hook was still running, GPG was waiting for my passphrase, or git itself had stalled. I looked for an extension that showed what git was doing, didn't find one, and wrote this instead.

## What you see

- **Push / pull:** git's own percent, transfer rate, and an ETA based on the current step's speed.
- **Commit:** which hook is running (pre-commit, lint-staged, husky, gpg, LFS), with an ETA based on how long your last 10 commits in that repo took.
- **Status bar:** the ✓✓ ☁↓ ☁↑ buttons at the bottom left show a spinner and live status while git runs.
- **Output panel:** "Git Progress" holds the full output of git and its hooks. Cancel stops the git command.

## Use

- Click the buttons in the status bar or in the Source Control title bar.
- Or run **Git: Commit / Pull / Push with Progress** from the command palette.
- `Ctrl+Alt+Enter` (`Cmd+Alt+Enter` on Mac) commits with the message typed in the Source Control box.

## Limits

- Git doesn't report a percent for commits, so the commit ETA comes from your past commit times. A new repo has no commit ETA until its first commit through the extension succeeds.
- Push runs a plain `git push`, so a branch without an upstream fails, and the output panel shows why.
