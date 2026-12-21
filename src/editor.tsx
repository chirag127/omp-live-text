import { signal, type UiNode } from "@oh-my-pi/pi-tui";

export function createEditor(initial: string, changed: (text: string) => void, done: (text: string | undefined) => void): UiNode {
  const text = signal(initial);
  const cursor = signal(initial.length);
  const undo: { from: number; to: number; text: string; cursor: number }[] = [];
  return <editor
    text={text}
    cursor={cursor}
    prompt="Live text > "
    placeholder="Enter sends, Escape cancels, Shift+Enter adds a line"
    maxLines={12}
    onEdit={edit => {
      if (edit.len !== text().length) return;
      if (edit.from !== edit.to || edit.text !== "") {
        undo.push({ from: edit.from, to: edit.from + edit.text.length, text: text().slice(edit.from, edit.to), cursor: cursor() });
        text.set(text().slice(0, edit.from) + edit.text + text().slice(edit.to));
        changed(text());
      }
      cursor.set(edit.cursor);
    }}
    onUndo={() => {
      const edit = undo.pop();
      if (!edit) return;
      text.set(text().slice(0, edit.from) + edit.text + text().slice(edit.to));
      cursor.set(edit.cursor);
      changed(text());
    }}
    onKey={key => {
      if (key.id !== "enter" && key.id !== "escape") return false;
      if (key.kind !== "press" || key.afterPaste) return true;
      if (key.id === "escape") done(undefined);
      else if (text().trim()) done(text());
      return true;
    }}
  /> as UiNode;
}
