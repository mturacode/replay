<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg">
    <img src="docs/banner-light.svg" alt="replay: two runs, one task. See where they parted ways." width="100%">
  </picture>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-2b50d8?style=flat-square" alt="MIT license">
  <img src="https://img.shields.io/badge/dependencies-0-218a56?style=flat-square" alt="No dependencies">
  <img src="https://img.shields.io/badge/node-20%2B-2b50d8?style=flat-square" alt="Node 20 or newer">
</p>

<p align="center"><a href="README.zh-CN.md">简体中文</a> · <a href="#use-it">Use it</a> · <a href="#what-you-learn">What you learn</a> · <a href="#limits">Limits</a></p>

The same task worked yesterday and failed today. `replay` puts the two agent runs side by side and shows the first step where they went different ways.

<p align="center"><img src="docs/demo.svg" alt="replay diff: the first three moves are the same, then run A reads the test and run B edits right away"></p>

Nothing has to be recorded first. Claude Code and Codex already keep a log of every session, and `replay` reads it.

## Use it

Needs Node 20 or newer.

```sh
npx github:mturacode/replay              # recent sessions of this folder
npx github:mturacode/replay diff 1 2     # where two of them parted ways
npx github:mturacode/replay play 1 2     # the same as a page you can play and send
npx github:mturacode/replay show 1       # every step of one run
```

<p align="center"><img src="docs/page.png" alt="The page: two columns of steps, the fork marked in red, a play button and a timeline below" width="860"></p>

The page is one file and needs no network. Press play, drag the timeline, or tap a step to see what came back. Keys and passwords it recognises are hidden. Look through it before you send it.

## What you learn

- **The fork.** Everything before it was the same, so the cause is there or just before it.
- **Same move, other result.** If `npm test` passed in one run and failed in the other, it says so.
- **Looks before the first edit,** failed steps, and whether the last test passed.
- **Which files only one of them changed.** An agent that edited the test instead of the code shows up here.

Also as a plugin, so you can ask "why did this work yesterday?":

```sh
# Claude Code, typed as messages
/plugin marketplace add mturacode/replay
/plugin install replay@replay

# Codex
codex plugin marketplace add mturacode/replay
codex plugin add replay@replay
```

## Limits

- Two steps count as the same when they do the same thing to the same file, or run the same command. Changed wording in a command counts as a different step.
- It shows where runs differ, not why the model chose so.
- Subagents appear as one step.

MIT
