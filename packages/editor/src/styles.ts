export const styles = `
.cms-editor { font: 14px/1.4 system-ui, sans-serif; color: #111827; height: 100vh; display: flex; flex-direction: column; }
.cms-editor * { box-sizing: border-box; }
.cms-toolbar { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-bottom: 1px solid #e5e7eb; background: #f9fafb; }
.cms-toolbar h1 { font-size: 15px; margin: 0; flex: 1; }
.cms-toolbar button { padding: 4px 12px; border: 1px solid #2563eb; background: #2563eb; color: white; border-radius: 4px; cursor: pointer; }
.cms-toolbar button:disabled { opacity: 0.5; cursor: default; }
.cms-toolbar button.cms-quiet { background: white; color: #1f2937; border-color: #d1d5db; }
.cms-status { color: #6b7280; }
.cms-message { margin: 0; padding: 6px 12px; background: #fef3c7; color: #92400e; }
.cms-slot { margin-left: 12px; }
.cms-outline button.cms-slot-name { color: #6b7280; font-size: 12px; }
.cms-outline button.cms-slot-name[aria-pressed="true"] { background: #fde68a; color: #111827; }
.cms-outline button[data-drop="before"] { box-shadow: 0 -2px 0 #16a34a; }
.cms-outline button[data-drop="after"] { box-shadow: 0 2px 0 #16a34a; }
.cms-outline button[data-drop="inside"] { outline: 2px solid #16a34a; }
.cms-outline button[data-drop="refused"] { outline: 2px solid #dc2626; }
.cms-outline button, .cms-palette button { touch-action: none; }
.cms-palette { display: flex; flex-wrap: wrap; gap: 4px; }
.cms-palette button { padding: 3px 8px; border: 1px solid #d1d5db; background: white; border-radius: 4px; cursor: pointer; font: inherit; }
.cms-panel section { margin-top: 16px; }
.cms-workspace { flex: 1; display: grid; grid-template-columns: 220px 1fr 280px; min-height: 0; }
.cms-panel { overflow: auto; padding: 12px; border-right: 1px solid #e5e7eb; }
.cms-panel:last-child { border-right: 0; border-left: 1px solid #e5e7eb; }
.cms-panel h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #6b7280; margin: 0 0 8px; }
.cms-outline, .cms-outline ul { list-style: none; margin: 0; padding: 0; }
.cms-outline ul { padding-left: 12px; }
.cms-outline button { display: block; width: 100%; text-align: left; padding: 3px 6px; border: 0; background: none; border-radius: 3px; cursor: pointer; font: inherit; }
.cms-outline button[aria-current="true"] { background: #dbeafe; }
.cms-canvas { min-width: 0; background: #e5e7eb; padding: 12px; }
.cms-canvas iframe { width: 100%; height: 100%; border: 0; background: white; }
.cms-field { display: block; margin-bottom: 10px; }
.cms-field-label { display: block; font-weight: 600; margin-bottom: 2px; }
.cms-field input[type="text"], .cms-field input[type="number"], .cms-field input[type="date"], .cms-field input[type="datetime-local"],
.cms-field input[type="search"], .cms-field select, .cms-field textarea { width: 100%; padding: 4px 6px; border: 1px solid #d1d5db; border-radius: 4px; font: inherit; }
.cms-field small { display: block; color: #6b7280; }
.cms-field small.cms-issue { color: #b91c1c; }
.cms-group { border: 1px solid #e5e7eb; border-radius: 4px; margin: 0; padding: 8px 8px 0; }
.cms-list-item { display: grid; grid-template-columns: 1fr auto; gap: 4px; align-items: start; }
.cms-ref ul { list-style: none; margin: 0 0 4px; padding: 0; }
.cms-ref li { display: flex; align-items: center; gap: 6px; padding: 2px 0; }
.cms-ref li > button[role="option"] { display: flex; align-items: center; gap: 6px; width: 100%; text-align: left; padding: 4px; border: 1px solid #e5e7eb; background: white; border-radius: 4px; cursor: pointer; font: inherit; }
.cms-ref-label { font-weight: 600; flex: 1; }
.cms-ref small { display: inline; }
.cms-ref-search { border: 1px solid #d1d5db; border-radius: 4px; padding: 6px; margin-top: 4px; }
.cms-empty { color: #6b7280; }
.cms-rich-surface { min-height: 4em; padding: 4px 6px; border: 1px solid #d1d5db; border-radius: 4px; background: white; }
.cms-rich-surface p, .cms-rich-surface h2, .cms-rich-surface h3 { margin: 0 0 4px; }
.cms-rich-tools { display: flex; gap: 4px; margin-bottom: 4px; }
.cms-link { display: grid; gap: 4px; }
.cms-canvas { overflow: auto; }
.cms-canvas iframe { display: block; margin: 0 auto; max-width: none; }
.cms-declaration { border: 1px solid #e5e7eb; border-radius: 4px; margin: 0 0 8px; padding: 6px; display: grid; grid-template-columns: 80px 1fr auto; gap: 4px; }
.cms-declaration legend { font-weight: 600; padding: 0 4px; }
.cms-declaration input, .cms-declaration select, .cms-add input { min-width: 0; padding: 3px 4px; border: 1px solid #d1d5db; border-radius: 4px; font: inherit; }
.cms-add { display: flex; gap: 4px; }
.cms-add input { flex: 1; }
.cms-issues { color: #b91c1c; margin: 0; padding-left: 16px; }
.cms-shell { display: grid; grid-template-columns: 180px 1fr; flex: 1; min-height: 0; }
.cms-nav { display: flex; flex-direction: column; gap: 2px; padding: 16px 12px; border-right: 1px solid #e5e7eb; background: #f9fafb; overflow: auto; }
.cms-nav a { padding: 4px 8px; border-radius: 4px; color: inherit; text-decoration: none; }
.cms-nav a:hover { background: #e5e7eb; }
.cms-shell > :last-child { overflow: auto; }
.cms-list-tools { display: flex; gap: 8px; margin-bottom: 12px; }
.cms-list-tools input { flex: 1; padding: 4px 6px; border: 1px solid #d1d5db; border-radius: 4px; font: inherit; }
.cms-button, .cms-form-actions button, .cms-pager button { padding: 4px 12px; border: 1px solid #d1d5db; background: white; color: #111827; border-radius: 4px; cursor: pointer; font: inherit; text-decoration: none; }
.cms-list th button { border: 0; background: none; font: inherit; font-weight: 600; cursor: pointer; padding: 0; }
.cms-list th[aria-sort="ascending"] button::after { content: " ↑"; }
.cms-list th[aria-sort="descending"] button::after { content: " ↓"; }
.cms-pager { display: flex; align-items: center; gap: 12px; margin-top: 12px; }
.cms-form { padding: 24px; max-width: 640px; }
.cms-form-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 16px; }
.cms-form section { margin-top: 24px; }
.cms-form h2 { font-size: 14px; }
.cms-version { border: 1px solid #e5e7eb; border-radius: 4px; padding: 8px; }
.cms-version dt { font-weight: 600; }
.cms-version dd { margin: 0 0 6px; overflow-wrap: anywhere; }
.cms-list { padding: 24px; max-width: 760px; }
.cms-list table { width: 100%; border-collapse: collapse; }
.cms-list th, .cms-list td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e5e7eb; }
`;
