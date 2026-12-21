import { expect, test } from "bun:test";
import { createEditor } from "../src/editor.tsx";

test("paste-adjacent Enter, key releases and repeats cannot submit or cancel", () => {
  const results: (string | undefined)[] = [];
  const node = createEditor("draft", () => {}, value => results.push(value));
  for (const id of ["enter", "escape"]) {
    node.handlers.onKey!({ id, raw: "", kind: "release" });
    node.handlers.onKey!({ id, raw: "", kind: "repeat" });
    node.handlers.onKey!({ id, raw: "", kind: "press", afterPaste: true });
  }
  expect(results).toEqual([]);
  node.handlers.onKey!({ id: "enter", raw: "\r", kind: "press" });
  expect(results).toEqual(["draft"]);
  node.dispose();
});

test("stale edits cannot overwrite the draft and undo restores the preceding edit", () => {
  const results: string[] = [];
  const node = createEditor("draft", value => results.push(value), () => {});
  node.handlers.onEdit!({ type: "edit", key: "", len: 0, from: 0, to: 0, text: "stale", cursor: 5 });
  expect(results).toEqual([]);
  node.handlers.onEdit!({ type: "edit", key: "", len: 5, from: 5, to: 5, text: "!", cursor: 6 });
  node.handlers.onUndo?.({ type: "undo", key: "" });
  expect(results).toEqual(["draft!", "draft"]);
  node.dispose();
});
