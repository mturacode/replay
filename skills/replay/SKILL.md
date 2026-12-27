---
name: replay
description: Compares agent runs from the logs of Claude Code and Codex. Use when the user asks what an agent did in an earlier session, why the same task worked once and failed another time, or wants a run as a page to share.
---

Run `node "<this skill's folder>/../../bin/replay.js"`.

1. `list` (add `--all` for every folder) to find the runs. Match them by the first message and the date. If more than one fits, ask.
2. `diff <a> <b> --json` for two runs. Tell the user the fork first: the last common step, what each did next, and any step that gave another result (`turn`).
3. Say what likely caused the difference, and mark it as your reading. The tool shows where, not why.
4. `play <a> [b] -o file.html --no-open` when they want to see or send it. Remind them to look through it first: it holds their messages and command output.
