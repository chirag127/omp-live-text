---
type: Architecture
title: OMP Live Text architecture
description: OMP Live Text provides an in-memory coding overlay without controlling the live call or provider transport.
tags: [omp, live-text, overlay, lifecycle]
generated: { by: "omp/gemini-4-carbon", at: "2026-12-22T20:00:00Z" }
sources:
  - id: readme
    resource: OMP Live Text repository README.md
    title: Interaction and lifecycle contract
  - id: package
    resource: OMP Live Text repository package.json
    title: Entry point and runtime requirements
---

# Architecture

The source entry index.ts registers an independent overlay through the public OMP extension API. It uses the published pi-tui editor and sends text to the coding agent with `pi.sendUserMessage(text, { deliverAs: "steer" })`. It does not replace the composer, control live transport, detect an active call, or make its own network or audio calls.[^readme][^package]

## Lifecycle and input

Only the main interactive TUI registers UI and listeners. Escape and send errors retain the in-memory draft; successful submission clears it. A canceled session switch retains it, a completed switch starts fresh, and shutdown clears it and removes the listener. Drafts and underlying exceptions are not logged.[^readme]

Pasted text is content. Paste-associated Enter, held key repeats, and releases cannot submit or cancel; submission requires a separate Enter press. Blank messages remain open. A shortcut conflict or failed conflict lookup disables the chord while preserving the slash command.[^readme]

## Compatibility

The package pins its OMP coding-agent and pi-tui peers to 19.8.6 and requires Bun 1.4.4+. Terminal shortcut delivery and hardware live-call interaction need separate manual verification. The source-loaded package has no separate build or lint pipeline.[^readme][^package]

See [commands](commands.md) for loading and offline checks.

[^readme]: Repository README.md, including drafts, lifecycle, compatibility, and checks.
[^package]: Repository package.json, including omp.extensions, peers, engines, and scripts.
