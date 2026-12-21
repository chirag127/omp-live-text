/** @jsxImportSource @oh-my-pi/pi-tui */
import { afterEach, expect, test } from "bun:test";
import type { ExtensionAPI, ExtensionContext, ExtensionCommandContext, ExtensionCustomFactory, ExtensionCustomOptions, TerminalInputHandler } from "@oh-my-pi/pi-coding-agent";
import type { UiNode } from "@oh-my-pi/pi-tui";
import { createTestTerminal, type TestTerminal } from "@oh-my-pi/pi-tui/testing/terminal";
import liveText from "../index.ts";

const cleanups: (() => void)[] = [];
afterEach(() => { for (const cleanup of cleanups.splice(0)) cleanup(); });
const flush = () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  setImmediate(resolve);
  return promise;
};

async function harness(options: { mode?: string; hasUI?: boolean; kind?: string; conflict?: boolean; conflictThrows?: boolean; noConflictAPI?: boolean; failSend?: boolean; failOverlay?: boolean } = {}) {
  const events = new Map<string, ((event: unknown, ctx: ExtensionContext) => unknown)[]>();
  const commands = new Map<string, { handler: (args: string, ctx: ExtensionCommandContext) => unknown }>();
  const listeners = new Set<TerminalInputHandler>();
  const notices: string[] = [];
  const sent: { text: string; options: unknown }[] = [];
  const overlays: ExtensionCustomOptions[] = [];
  let term: TestTerminal | undefined;
  let view: UiNode | undefined;
  let liveKeys = 0;
  const ctx = {
    mode: options.mode ?? "tui", hasUI: options.hasUI ?? true,
    agent: { kind: options.kind ?? "main" },
    ui: {
      notify: (text: string) => notices.push(text),
      onTerminalInput: (handler: TerminalInputHandler) => {
        listeners.add(handler);
        return () => { listeners.delete(handler); };
      },
      custom: async <T,>(factory: ExtensionCustomFactory<T>, settings: ExtensionCustomOptions) => {
        overlays.push(settings);
        if (options.failOverlay) throw new Error("private overlay details");
        const result = Promise.withResolvers<T>();
        const abort = () => result.reject(settings.signal?.reason);
        settings.signal?.addEventListener("abort", abort, { once: true });
        try {
          const node = await factory(
            { requestRender() {}, size: () => ({ columns: 80, rows: 24 }), suspend: run => run() },
            {} as never, {} as never, value => result.resolve(value),
          );
          view = node as UiNode;
          term = createTestTerminal(() => ({ layer: node as UiNode }));
          // The published custom overlay focuses the returned root node.
          term.focus(view);
          return await result.promise;
        } finally {
          settings.signal?.removeEventListener("abort", abort);
          term?.dispose();
          term = undefined;
        }
      },
    },
  } as unknown as ExtensionCommandContext;
  const pi = {
    on: (name: string, handler: (event: unknown, ctx: ExtensionContext) => unknown) => {
      events.set(name, [...(events.get(name) ?? []), handler]);
    },
    registerCommand: (name: string, command: { handler: (args: string, ctx: ExtensionCommandContext) => unknown }) => commands.set(name, command),
    sendUserMessage: async (text: string, settings: unknown) => {
      if (options.failSend) throw new Error(text);
      sent.push({ text, options: settings });
    },
    getShortcutConflict: options.noConflictAPI ? undefined : () => {
      if (options.conflictThrows) throw new Error("private conflict details");
      return options.conflict ? { kind: "reserved" } : undefined;
    },
  };
  liveText(pi as unknown as ExtensionAPI);
  cleanups.push(() => term?.dispose());
  const emit = async (name: string) => {
    for (const handler of events.get(name) ?? []) await handler({}, ctx);
    await flush();
  };
  return {
    pi, ctx, commands, listeners, notices, sent, overlays, emit,
    get term() { return term; }, get view() { return view; },
    get liveKeys() { return liveKeys; },
    raw(data: string) {
      for (const listener of [...listeners].reverse()) if (listener(data)?.consume) return true;
      liveKeys++;
      return false;
    },
    open() { return Promise.resolve(commands.get("live-text")!.handler("", ctx)); },
  };
}

test("/live-text opens an independent editor and submits a coding-agent steer", async () => {
  const h = await harness();
  expect(h.commands.has("live-text")).toBe(true);
  await h.emit("session_start");
  const opening = h.open();
  await flush();
  expect(h.overlays[0]?.overlay).toBe(true);
  expect(h.overlays[0]?.signal).toBeInstanceOf(AbortSignal);
  expect(h.view?.kind).toBe("editor");
  h.term!.type("Keep the live call open");
  h.term!.press("enter");
  await opening;
  expect(h.sent).toEqual([{ text: "Keep the live call open", options: { deliverAs: "steer" } }]);
  expect(h.term).toBeUndefined();
});

test("the chord precedes the live panel, opens once, and Escape preserves a draft", async () => {
  const h = await harness();
  await h.emit("session_start");
  await h.emit("session_start");
  expect(h.listeners.size).toBe(1);
  expect(h.raw("\x1b[116;7u")).toBe(true);
  await flush();
  expect(h.liveKeys).toBe(0);
  h.raw("\x1b\x14");
  await h.open();
  expect(h.overlays).toHaveLength(1);
  h.term!.type("unfinished draft");
  h.term!.press("escape");
  await flush();
  expect(h.sent).toEqual([]);
  expect(h.term).toBeUndefined();
  const reopening = h.open();
  await flush();
  expect(h.term!.screen().join("\n")).toContain("unfinished draft");
  h.term!.press("enter");
  await reopening;
  expect(h.sent).toEqual([{ text: "unfinished draft", options: { deliverAs: "steer" } }]);
});

test("session_shutdown cancels the overlay, removes its listener and clears its draft", async () => {
  const h = await harness();
  await h.emit("session_start");
  const opening = h.open();
  await flush();
  h.term!.type("old session draft");
  const stale = [...h.listeners][0]!;
  await h.emit("session_shutdown");
  await opening;
  expect(h.overlays[0]!.signal!.aborted).toBe(true);
  expect(h.listeners.size).toBe(0);
  expect(stale("\x1b[116;7u")).toBeUndefined();
  expect(h.sent).toEqual([]);
  expect(h.notices).toEqual([]);
  await h.emit("session_start");
  const next = h.open();
  await flush();
  expect(h.term!.screen().join("\n")).not.toContain("old session draft");
  h.term!.press("escape");
  await next;
});

test("a canceled switch keeps the draft and chord; a completed switch starts clean", async () => {
  const h = await harness();
  await h.emit("session_start");
  const opening = h.open();
  await flush();
  h.term!.type("session draft");
  await h.emit("session_before_switch");
  await opening;
  expect(h.overlays[0]!.signal!.aborted).toBe(true);
  expect(h.sent).toEqual([]);
  expect(h.listeners.size).toBe(1);
  expect(h.raw("\x1b[116;7u")).toBe(true);
  await flush();
  expect(h.term!.screen().join("\n")).toContain("session draft");
  await h.emit("session_before_switch");
  const oldListener = [...h.listeners][0]!;
  await h.emit("session_switch");
  expect(oldListener("\x1b[116;7u")).toBeUndefined();
  expect(h.listeners.size).toBe(1);
  expect(h.raw("\x1b[116;7u")).toBe(true);
  await flush();
  expect(h.term!.screen().join("\n")).not.toContain("session draft");
  h.term!.press("escape");
  await flush();
  expect(h.sent).toEqual([]);
});

test.each([
  { mode: "rpc" }, { hasUI: false }, { kind: "subagent" },
])("does not open or listen outside a main TUI session: %j", async options => {
  const h = await harness(options);
  await h.emit("session_start");
  await h.open();
  expect(h.listeners.size).toBe(0);
  expect(h.overlays).toEqual([]);
  expect(h.sent).toEqual([]);
});

test.each([{ conflict: true }, { conflictThrows: true }])("disables a conflicting or unverifiable chord but keeps the command: %j", async options => {
  const h = await harness(options);
  await h.emit("session_start");
  expect(h.listeners.size).toBe(0);
  expect(h.notices.join(" ")).toContain("Ctrl+Alt+T");
  expect(h.notices.join(" ")).not.toContain("private conflict details");
  const opening = h.open();
  await flush();
  h.term!.type("command still works");
  h.term!.press("enter");
  await opening;
  expect(h.sent[0]?.text).toBe("command still works");
});

test("older hosts without conflict lookup still install the explicit chord", async () => {
  const h = await harness({ noConflictAPI: true });
  await h.emit("session_start");
  expect(h.raw("\x1b[116;7u")).toBe(true);
  await flush();
  h.term!.press("escape");
  await flush();
  expect(h.sent).toEqual([]);
});

test("edits Unicode, lines and paste without submitting pasted control keys", async () => {
  const h = await harness();
  await h.emit("session_start");
  const opening = h.open();
  await flush();
  h.term!.type("ab界");
  h.term!.press("left");
  h.term!.press("backspace");
  h.term!.type("B");
  h.term!.press("end");
  h.term!.press("shift+enter");
  h.term!.paste("line two\n/exit\x1b[31m\x03");
  expect(h.sent).toEqual([]);
  h.view!.handlers.onKey!({ id: "enter", kind: "press", raw: "\r", afterPaste: true });
  h.term!.press("enter", { kind: "release" });
  h.term!.press("enter", { kind: "repeat" });
  expect(h.sent).toEqual([]);
  h.term!.press("enter");
  await opening;
  expect(h.sent[0]?.text).toBe("aB界\nline two\n/exit");
});

test("blank submissions stay open and Escape is local", async () => {
  const h = await harness();
  await h.emit("session_start");
  const opening = h.open();
  await flush();
  h.term!.type("   ");
  h.term!.press("enter");
  await flush();
  expect(h.sent).toEqual([]);
  expect(h.term).toBeDefined();
  h.term!.press("escape");
  await opening;
  expect(h.liveKeys).toBe(0);
});

test("send errors retain the draft without exposing text in notices", async () => {
  const options = { failSend: true };
  const h = await harness(options);
  await h.emit("session_start");
  const opening = h.open();
  await flush();
  h.term!.type("private typed text");
  h.term!.press("enter");
  await opening;
  expect(h.sent).toEqual([]);
  expect(h.notices).toHaveLength(1);
  expect(h.notices[0]).not.toContain("private typed text");
  options.failSend = false;
  const retry = h.open();
  await flush();
  expect(h.term!.screen().join("\n")).toContain("private typed text");
  h.term!.press("enter");
  await retry;
  expect(h.sent[0]?.text).toBe("private typed text");
  const next = h.open();
  await flush();
  expect(h.term!.screen().join("\n")).not.toContain("private typed text");
  h.term!.press("escape");
  await next;
});

test("overlay failures are reported safely and do not block retry", async () => {
  const options = { failOverlay: true };
  const h = await harness(options);
  await h.emit("session_start");
  await h.open();
  expect(h.notices).toHaveLength(1);
  expect(h.notices[0]).not.toContain("private overlay details");
  options.failOverlay = false;
  const retry = h.open();
  await flush();
  h.term!.press("escape");
  await retry;
  expect(h.sent).toEqual([]);
});
