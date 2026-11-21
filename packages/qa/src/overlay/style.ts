/** The overlay's own styles, inside its shadow root: quiet, neutral, light or dark as the system is. */
export const STYLE = `
:host { all: initial; position: fixed; inset: 0 auto auto 0; width: 0; height: 0; z-index: 2147483647; }
* { box-sizing: border-box; }
.root {
  --bg: #ffffff; --fg: #1c1c1e; --muted: #6c6c72; --line: #d9d9de; --soft: #f3f3f5; --accent: #2f62c8; --accent-fg: #ffffff; --danger: #b3261e;
  font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--fg); color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  .root { --bg: #1f1f22; --fg: #ececef; --muted: #a0a0a8; --line: #3a3a40; --soft: #2a2a2e; --accent: #7aa2f7; --accent-fg: #111114; --danger: #f2867e; color-scheme: dark; }
}
button, input, select, textarea { font: inherit; color: inherit; }
button { cursor: pointer; border: 1px solid var(--line); background: var(--bg); border-radius: 6px; padding: 3px 9px; }
button:hover { background: var(--soft); }
button.primary { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
button.link { border: none; background: none; padding: 0; color: var(--accent); text-decoration: underline; }
button.danger { color: var(--danger); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fab {
  position: fixed; width: 40px; height: 40px; border-radius: 50%; padding: 0; font-weight: 600; letter-spacing: .02em;
  background: var(--bg); border: 1px solid var(--line); box-shadow: 0 2px 8px rgb(0 0 0 / .18); touch-action: none; user-select: none;
}
.fab .badge { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; border-radius: 9px; padding: 0 5px; font-size: 11px; line-height: 18px; background: var(--accent); color: var(--accent-fg); }
.panel {
  position: fixed; top: 12px; width: 360px; max-width: calc(100vw - 24px); max-height: calc(100vh - 24px); overflow: auto;
  background: var(--bg); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 6px 24px rgb(0 0 0 / .2);
}
.panel.right { right: 12px; } .panel.left { left: 12px; }
.head { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid var(--line); position: sticky; top: 0; background: var(--bg); }
.head .title { flex: 1; font-weight: 600; } .head .where { color: var(--muted); font-weight: 400; }
.tabs { display: flex; gap: 4px; padding: 8px 10px 0; }
.tabs button[aria-pressed="true"] { background: var(--soft); border-color: var(--fg); }
.body { padding: 10px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.muted { color: var(--muted); }
code { font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--soft); border-radius: 4px; padding: 1px 4px; overflow-wrap: anywhere; }
textarea { width: 100%; min-height: 84px; resize: vertical; border: 1px solid var(--line); border-radius: 6px; padding: 6px 8px; background: var(--bg); }
select { border: 1px solid var(--line); border-radius: 6px; padding: 3px 6px; background: var(--bg); max-width: 100%; }
.row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; min-width: 0; }
.row > * { min-width: 0; }
.kinds { display: flex; gap: 4px; border: none; padding: 0; margin: 0; }
.kinds label { border: 1px solid var(--line); border-radius: 6px; padding: 2px 8px; cursor: pointer; }
.kinds input { position: absolute; opacity: 0; pointer-events: none; }
.kinds label:has(input:checked) { background: var(--accent); color: var(--accent-fg); border-color: var(--accent); }
.kinds label:has(input:focus-visible) { outline: 2px solid var(--accent); }
.drop { border: 1px dashed var(--line); border-radius: 6px; padding: 8px; color: var(--muted); text-align: center; }
.drop.over { border-color: var(--accent); color: var(--fg); }
.thumbs { display: flex; gap: 6px; flex-wrap: wrap; }
.thumb { position: relative; }
.thumb img { display: block; width: 64px; height: 64px; object-fit: cover; border-radius: 4px; border: 1px solid var(--line); }
.thumb button { position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; padding: 0; border-radius: 50%; line-height: 1; font-size: 11px; }
ul.list { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.item { border: 1px solid var(--line); border-radius: 8px; padding: 8px; display: grid; gap: 4px; }
.item p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.tag { display: inline-block; border-radius: 4px; padding: 0 6px; background: var(--soft); font-size: 12px; }
.flow { display: grid; gap: 2px; }
.flow ol { margin: 0; padding-left: 20px; color: var(--muted); }
.flow a { color: var(--accent); }
.outline { position: fixed; pointer-events: none; border: 2px solid var(--accent); background: rgb(47 98 200 / .12); border-radius: 2px; }
.outline span { position: absolute; left: -2px; bottom: 100%; background: var(--accent); color: var(--accent-fg); font: 11px/16px ui-monospace, Menlo, monospace; padding: 0 4px; white-space: nowrap; max-width: 60vw; overflow: hidden; text-overflow: ellipsis; }
.pickbar { position: fixed; top: 12px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; align-items: center; padding: 6px 10px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 4px 16px rgb(0 0 0 / .18); }
.toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); padding: 6px 12px; background: var(--fg); color: var(--bg); border-radius: 6px; }
[hidden] { display: none !important; }
`;
