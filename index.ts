import type { ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { decodeKey } from "@oh-my-pi/pi-tui/driver/input/keys";
import { createEditor } from "./src/editor.tsx";

const CHORD = "ctrl+alt+t";

export default function liveText(pi: ExtensionAPI): void {
  let draft = "";
  let active: AbortController | undefined;
  let unsubscribe: (() => void) | undefined;
  let ready = false;

  function cancelSession(): void {
    ready = false;
    unsubscribe?.();
    unsubscribe = undefined;
    active?.abort();
    active = undefined;
    draft = "";
  }

  async function open(ctx: ExtensionContext): Promise<void> {
    if (ctx.mode !== "tui" || !ctx.hasUI || ctx.agent.kind !== "main") return;
    if (!ready || active) return;
    const controller = new AbortController();
    active = controller;
    try {
      const text = await ctx.ui.custom<string | undefined>(
        (_ui, _theme, _keys, done) => createEditor(draft, value => {
          if (!controller.signal.aborted) draft = value;
        }, done),
        { overlay: true, signal: controller.signal },
      );
      if (controller.signal.aborted || text === undefined) return;
      await pi.sendUserMessage(text, { deliverAs: "steer" });
      if (!controller.signal.aborted) draft = "";
    } catch {
      if (!controller.signal.aborted) {
        ctx.ui.notify("Live text could not be sent. Your draft is kept; reopen /live-text to retry.", "error");
      }
    } finally {
      if (active === controller) active = undefined;
    }
  }

  pi.registerCommand("live-text", {
    description: "Write a coding-agent steer in an independent overlay",
    handler: (_args, ctx) => open(ctx),
  });

  function startSession(ctx: ExtensionContext): void {
    if (ctx.mode !== "tui" || !ctx.hasUI || ctx.agent.kind !== "main") return;
    cancelSession();
    ready = true;
    try {
      if (pi.getShortcutConflict?.(CHORD)) {
        ctx.ui.notify("Live text: Ctrl+Alt+T is already bound. Use /live-text instead.", "warning");
        return;
      }
    } catch {
      ctx.ui.notify("Live text: Ctrl+Alt+T could not be checked. Use /live-text instead.", "warning");
      return;
    }
    let listening = true;
    const remove = ctx.ui.onTerminalInput(data => {
      if (!listening) return;
      const key = decodeKey(data, { kitty: true, backspaceIsCtrl: false });
      if (key?.id !== CHORD) return;
      if (key.kind === "press") void open(ctx);
      return { consume: true };
    });
    unsubscribe = () => { listening = false; remove(); };
  }
  pi.on("session_start", (_event, ctx) => startSession(ctx));
  pi.on("session_switch", (_event, ctx) => startSession(ctx));
  pi.on("session_before_switch", (_event, ctx) => {
    if (ctx.agent.kind !== "main") return;
    // A later extension may cancel the switch. Keep the outgoing listener and draft
    // until session_switch commits it; the host parks and restores that listener.
    active?.abort();
    active = undefined;
  });
  pi.on("session_shutdown", (_event, ctx) => {
    if (ctx.agent.kind === "main") cancelSession();
  });
}
