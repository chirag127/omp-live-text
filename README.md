# OMP Live Text

Package: `omp-live-text`. Directory: `extensions/live-text`. These identifiers are unchanged.

Write to the coding agent while a live call stays open. The extension opens an independent text overlay through the public Oh My Pi extension API. It does not replace the live panel or control the call.

## Requirements and loading

The package targets Oh My Pi 19.8.6 and Bun 1.4.4 or newer. Development dependencies are pinned to released npm packages. Runtime imports never point at a source checkout.

From this directory, install the pinned development dependencies:

```sh
bun install --frozen-lockfile --ignore-scripts
```

From this extension directory, load it in a new Oh My Pi session:

```sh
omp --extension ./index.ts
```

To work in another project, launch OMP from that project's directory and pass the absolute path to this clone's `index.ts`.

The runtime entry is `index.ts`. The package also declares it in `omp.extensions` for package discovery. Load it only once per session. No npm publication is assumed. Loading this package does not build, replace, or restart Oh My Pi.

## Use

Run `/live-text`, or press **Ctrl+Alt+T** while the live panel has focus. The terminal input listener takes that chord before the focused panel receives it. Repeated presses cannot open a second overlay.

Type your message and press Enter to submit it with `pi.sendUserMessage(text, { deliverAs: "steer" })`. Shift+Enter adds a line. Escape closes only the text overlay and keeps its draft. Blank messages stay open. The editor uses the published `pi-tui` editor for cursor movement, selection, deletion, multiline paste, and undo.

Pasted text is content, not commands. Enter arriving with a bracketed paste, held key repeats, and key releases cannot submit or cancel the overlay. A separate Enter press submits the draft.

## Configuration

No separate provider credentials are required: submitted text uses OMP's configured coding-agent route. Use `/live-text` if Ctrl+Alt+T is unavailable or conflicts with another shortcut. The overlay's draft is session memory, not a saved configuration file; the lifecycle rules below govern when it is retained or cleared.

## Drafts and lifecycle

Drafts live only in memory. Escape and send errors keep the current draft. Successful submission clears it. A session switch closes the overlay before the switch. If the switch is canceled, the draft and chord remain available. A completed switch starts with a fresh draft and listener. Shutdown cancels the overlay, clears the draft, and removes the listener.

Errors produce a fixed notification without the typed text or the underlying exception. Reopen `/live-text` to retry a retained draft. The extension does not log drafts. Once submitted, text follows the coding agent's normal transcript and provider handling.

## Compatibility and limits

The extension runs only in the main interactive TUI session. It does not open UI or register input listeners in subagents, RPC, or other non-TUI modes.

When the host exposes `getShortcutConflict`, the extension checks Ctrl+Alt+T at session initialization. A conflict or failed check disables the chord but leaves `/live-text` available. Older hosts without that lookup install the chord without conflict verification. Terminal or operating system shortcuts can prevent delivery of Ctrl+Alt+T; the terminal must encode the modifiers distinctly. Legacy ESC plus Ctrl+T and Kitty key encoding are supported.

There is no public hook here to detect whether a live call is active or intercept its internal provider transport. The extension therefore also works when no live call is open. It sends a coding-agent steer, not a message directly to Gemini or another live provider. When the coding agent is idle, normal `sendUserMessage` behavior starts a turn.

This package does not port built-in live transport, dock layout, audio capture, provider routing, or private bridge changes. It makes no network or audio calls of its own and does not patch private internals. Escape does not invoke any call-stop API.

## Development checks

```sh
bun run test
bun run check
bun run test:coverage
```

Tests invoke the extension factory and its registered lifecycle and command handlers. The real published `pi-tui` terminal backend exercises the overlay editor. The host API is isolated in the test harness, and tests do not connect to providers or start real calls. Physical terminal shortcut delivery and an installed live call require a manual integration check; unit tests do not establish those results.

TypeScript checks source and tests without emitting a build. This source-loaded extension has no separate build or lint pipeline.

## License

MIT. See [LICENSE](LICENSE).
