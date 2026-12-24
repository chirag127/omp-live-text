# OMP Live Text

## Commands

```sh
bun install --frozen-lockfile --ignore-scripts
bun run test
bun run check
bun run test:coverage
omp --extension ./index.ts
```

Run from this child directory. Use OMP 19.8.6 and Bun 1.4.4+.
Do not register and explicitly load the same extension twice.

## Boundaries

- Read [local knowledge](./okf/index.md). Optional family-wide guidance is in the public [umbrella](https://github.com/chirag127/omp-extensions); this child can be cloned and developed independently.
- Work from this repository, preserve unrelated changes, and commit only assigned changes. Keep tests offline and run the scoped tests and type check for affected code before publishing.
- This leaf owns overlay architecture, commands, and lessons. Commit child changes before an authorized parent gitlink update.
- Preserve the normal composer, built-in live panel, and provider transport. This extension makes no audio or network calls of its own.
- UI and input listeners belong only in the main interactive TUI, never in subagents or RPC.
- Drafts stay in memory. Do not log their text or underlying exceptions. Preserve lifecycle cancellation and separate explicit submission after paste.
- Tests are offline. They do not establish physical shortcut delivery or installed live-call behavior.
- Keep secrets, private machine configuration, transcripts, and corporate integration details out of this public repository.
