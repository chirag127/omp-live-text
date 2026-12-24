---
type: Runbook
title: OMP Live Text commands
description: Installation, loading, interaction, and offline checks for OMP Live Text.
tags: [omp, live-text, commands, checks]
generated: { by: "omp/gemini-4-carbon", at: "2026-12-22T20:00:00Z" }
sources:
  - id: readme
    resource: OMP Live Text repository README.md
    title: Loading and interaction
  - id: package
    resource: OMP Live Text repository package.json
    title: Check scripts
---

# Commands

From the extension directory, install the pinned dependencies and load the source entry once. From another project, pass the absolute entry path instead.[^readme]

```sh
bun install --frozen-lockfile --ignore-scripts
omp --extension ./index.ts
```

Use `/live-text` or Ctrl+Alt+T to open the overlay. Enter submits, Shift+Enter adds a line, and Escape closes the overlay without stopping a call. No separate provider credentials are required; submitted text uses the normal coding-agent route.[^readme]

## Offline checks

```sh
bun run test
bun run check
bun run test:coverage
```

The test script runs `bun test test/`, the type check is non-emitting, and coverage is optional. Tests exercise registered lifecycle and command handlers with the published terminal editor, not live provider connections. They do not prove physical shortcut delivery.[^readme][^package]

See [architecture](architecture.md) for draft and mode boundaries.

[^readme]: Repository README.md, requirements, use, configuration, and development checks.
[^package]: Repository package.json scripts.
